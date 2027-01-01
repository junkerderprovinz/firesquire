# Advice on the server's settings, for firesquire-check.sh: shares whose files
# sit where their settings do not want them, and plugins that are behind or
# not made for this Unraid. Every finding carries the tier config, so it never
# moves the reboot verdict. Only array disks Unraid reports awake are looked
# at. The engine sources this file after firesquire-more.sh and brings add()
# and plural().
# shellcheck shell=bash

FS_SHARES_INI="${FS_SHARES_INI:-/var/local/emhttp/shares.ini}"
FS_DISKS_INI="${FS_DISKS_INI:-/var/local/emhttp/disks.ini}"
FS_MNT="${FS_MNT:-/mnt}"
FS_POOLS="${FS_POOLS:-/boot/config/pools}"
FS_PLUGINS="${FS_PLUGINS:-/var/log/plugins}"
FS_PLUGINS_NEW="${FS_PLUGINS_NEW:-/tmp/plugins}"
FS_UNRAID_VERSION="${FS_UNRAID_VERSION:-/etc/unraid-version}"
FS_TEMPLATES="${FS_TEMPLATES:-/boot/config/plugins/dockerMan/templates-user}"
CONFIG_FOUND=0

# shares prints each share as name, cache setting, pool and whether Unraid
# keeps it on its pool alone, with "-" for an empty value.
shares() {
  awk '
    function flush() { if (n != "") print n, (u == "" ? "-" : u), (p == "" ? "-" : p), (x == "" ? "-" : x) }
    function val(   v) { v = $0; sub(/^[^=]*="?/, "", v); sub(/"?\r?$/, "", v); return v }
    /^\[/ { flush(); n = ""; u = ""; p = ""; x = "" }
    /^name=/ { n = val() }
    /^useCache=/ { u = val() }
    /^cachePool=/ { p = val() }
    /^exclusive=/ { x = val() }
    END { flush() }' "$FS_SHARES_INI" 2>/dev/null
}

# awake_disks lists the array's data disks that are spinning.
awake_disks() {
  awk '
    function flush() { if (n != "" && t == "Data" && s != "1") print n }
    function val(   v) { v = $0; sub(/^[^=]*="?/, "", v); sub(/"?\r?$/, "", v); return v }
    /^\[/ { flush(); n = ""; t = ""; s = "" }
    /^name=/ { n = val() }
    /^type=/ { t = val() }
    /^spundown=/ { s = val() }
    END { flush() }' "$FS_DISKS_INI" 2>/dev/null
}

config_warn() { CONFIG_FOUND=1; add config "$@"; }

config_shares() {
  local name use pool excl on d paths path share
  while read -r name use pool excl; do
    if [ "$use" = only ] && [ "$excl" != yes ]; then
      on=""
      for d in $(awake_disks); do
        [ -d "$FS_MNT/$d/$name" ] && on="${on:+$on, }$d"
      done
      if [ -n "$on" ]; then
        config_warn share_place warn cfg_cache_only_array "$name|$on" "The share $name is set to live on its pool only, yet it has files on $on. The mover leaves them there, so move them by hand or set the share to move them to the pool."
      fi
    fi
    case "$use" in
      yes|only|prefer)
        if [ "$pool" != - ] && [ ! -f "$FS_POOLS/$pool.cfg" ]; then
          config_warn share_pool warn cfg_pool_missing "$name|$pool" "The share $name uses the pool $pool, which does not exist on this server. Pick one of your pools in the share's settings."
        fi ;;
    esac
  done < <(shares)

  # Containers and VMs run from these, and on the array they are slow and keep the disks awake.
  paths="$(ini_get DOCKER_APP_CONFIG_PATH "$FS_DOCKER_CFG")"
  if [ "$(ini_get DOCKER_ENABLED "$FS_DOCKER_CFG")" = yes ]; then paths="$paths $(ini_get DOCKER_IMAGE_FILE "$FS_DOCKER_CFG")"; fi
  if [ "$(ini_get SERVICE "$FS_DOMAIN_CFG")" = enable ]; then paths="$paths $(ini_get IMAGE_FILE "$FS_DOMAIN_CFG") $(ini_get DOMAINDIR "$FS_DOMAIN_CFG")"; fi
  local seen=" "
  for path in $paths; do
    case "$path" in /mnt/user/*) ;; *) continue ;; esac
    share="${path#/mnt/user/}"; share="${share%%/*}"
    case "$seen" in *" $share "*) continue ;; esac
    seen="$seen$share "
    use="$(shares | awk -v s="$share" '$1 == s { print $2; exit }')"
    case "$use" in
      no|yes)
        config_warn share_array warn cfg_on_array "$share|$path|$use" "The share $share holds $path, but its setting ($use) puts the files on the array, where containers and VMs run slowly and keep the disks awake. Keep it on a pool." ;;
    esac
  done
}

# plg reads an attribute of a plugin file the way Unraid's plugin manager does.
plg() { /usr/local/sbin/plugin "$1" "$2" 2>/dev/null; }

attr() {
  local v
  v="$(plg "$1" "$2")"
  case "$v" in plugin:*) ;; *) printf '%s' "$v" ;; esac
}

older() { [ "$1" != "$2" ] && [ "$(printf '%s\n%s\n' "$1" "$2" | sort -V | head -n1)" = "$1" ]; }

# config_plugins compares every plugin with the copy Unraid's own update
# check left in /tmp/plugins, newer by Unraid's rule of a plain string
# compare, and with the oldest and newest Unraid it says it runs on.
config_plugins() {
  local f name old new min max os behind="" nbehind=0 unfit="" nunfit=0
  os="$(sed -n 's/^version="\{0,1\}\([^"]*\)"\{0,1\}$/\1/p' "$FS_UNRAID_VERSION" 2>/dev/null | head -n1)"
  for f in "$FS_PLUGINS"/*.plg; do
    [ -f "$f" ] || continue
    name="${f##*/}"; name="${name%.plg}"
    [ "$name" = unRAIDServer ] && continue
    if [ -f "$FS_PLUGINS_NEW/$name.plg" ]; then
      old="$(attr version "$f")"; new="$(attr version "$FS_PLUGINS_NEW/$name.plg")"
      if [ -n "$new" ] && [[ "$new" > "$old" ]]; then behind="${behind:+$behind, }$name"; nbehind=$((nbehind + 1)); fi
    fi
    [ -n "$os" ] || continue
    min="$(attr min "$f")"; max="$(attr max "$f")"
    if { [ -n "$max" ] && older "$max" "$os"; } || { [ -n "$min" ] && older "$os" "$min"; }; then
      unfit="${unfit:+$unfit, }$name"; nunfit=$((nunfit + 1))
    fi
  done
  if [ -n "$behind" ]; then
    config_warn plugins warn cfg_plugin_update "$behind|$nbehind" "$(plural "$nbehind" 'An update waits for this plugin' 'Updates wait for these plugins'): $behind. Install $(plural "$nbehind" it them) on the Plugins tab."
  fi
  if [ -n "$unfit" ]; then
    config_warn plugins warn cfg_plugin_unfit "$unfit|$nunfit|$os" "$(plural "$nunfit" 'This plugin is' 'These plugins are') not made for Unraid $os: $unfit. Look for a newer version or a replacement."
  fi
}

# config_templates looks at the container templates on the flash: one that
# isn't valid XML, two for the same container name, and settings Docker refuses
# when the container is set up again (a port that isn't a number, a path that
# isn't absolute or a network that is gone).
config_templates() {
  local f base nets="" broken="" nbroken=0 bad="" nbad=0 names="" dupes ndupes what
  if command -v docker >/dev/null 2>&1 && docker info >/dev/null 2>&1; then
    nets=" $(docker network ls --format '{{.Name}}' 2>/dev/null | tr '\n' ' ') "
  fi
  for f in "$FS_TEMPLATES"/my-*.xml; do
    [ -f "$f" ] || continue
    base="${f##*/}"
    if command -v xmllint >/dev/null 2>&1 && ! xmllint --noout "$f" >/dev/null 2>&1; then
      broken="${broken:+$broken, }$base"; nbroken=$((nbroken + 1))
      continue
    fi
    names="$names$(sed -n 's:.*<Name>\(.*\)</Name>.*:\1:p' "$f" | head -n1)"$'\t'"$base"$'\n'
    while IFS= read -r what; do
      bad="${bad:+$bad, }$base ($what)"; nbad=$((nbad + 1))
    done < <(awk -v nets="$nets" '
      function attr(a,   v) { if (!match($0, a "=\"[^\"]*\"")) return ""; v = substr($0, RSTART, RLENGTH); sub(/^[^"]*"/, "", v); sub(/"$/, "", v); return v }
      function body(   v) { if (!match($0, />[^<]*<\//)) return ""; v = substr($0, RSTART + 1, RLENGTH - 3); gsub(/^[ \t]+|[ \t]+$/, "", v); return v }
      /<Network>/ && nets != "" { n = body(); if (n != "" && n !~ /^(host|bridge|none|container:.*)$/ && index(nets, " " n " ") == 0) print n }
      /<Config / && attr("Type") == "Port" { v = body(); if (v != "" && (v !~ /^[0-9]+(-[0-9]+)?$/ || v + 0 > 65535)) print attr("Name") }
      /<Config / && attr("Type") == "Path" { v = body(); if (v != "" && v !~ /^\//) print attr("Name") }' "$f")
  done
  dupes="$(printf '%s' "$names" | LC_ALL=C sort -t$'\t' -k1,1 -k2,2 | awk -F'\t' '
    $1 == "" { next }
    $1 == last { files = files ", " $2; n++; next }
    { if (n > 1) out = out (out == "" ? "" : "; ") last " (" files ")"; last = $1; files = $2; n = 1 }
    END { if (n > 1) out = out (out == "" ? "" : "; ") last " (" files ")"; print out }')"
  if [ -n "$broken" ]; then
    config_warn templates warn cfg_tpl_broken "$broken|$nbroken" "$(plural "$nbroken" 'This container template is' 'These container templates are') not valid XML, so Unraid cannot set the container up again from it: $broken."
  fi
  if [ -n "$dupes" ]; then
    ndupes=$(awk -F'; ' '{ print NF }' <<< "$dupes")
    config_warn templates warn cfg_tpl_dupe "$dupes|$ndupes" "$(plural "$ndupes" 'Two templates are' 'Templates are') named for the same container, so a reinstall may pick the wrong one: $dupes. Delete the one you no longer use."
  fi
  if [ -n "$bad" ]; then
    config_warn templates warn cfg_tpl_values "$bad|$nbad" "$(plural "$nbad" 'A template holds a setting' 'Templates hold settings') Docker refuses when the container is set up again (a port that isn't a number, a path that isn't absolute or a network that is gone): $bad."
  fi
  return 0
}

# config_risky names each container that may do much more than a container
# usually can: privileged, access to Docker itself, the host's processes or
# extra rights that reach into the host. Many apps need this, so it is advice
# the Health tab lets you hide line by line.
config_risky() {
  command -v docker >/dev/null 2>&1 && docker info >/dev/null 2>&1 || return 0
  local ids name priv pid caps mounts why cap risky
  ids="$(docker ps -aq 2>/dev/null)"
  [ -n "$ids" ] || return 0
  # shellcheck disable=SC2086
  while IFS='|' read -r name priv pid caps mounts; do
    why=""
    [ "$priv" = true ] && why="privileged"
    case ",$mounts" in
      *,/var/run,*|*,/run,*|*/docker.sock,*) why="${why:+$why,}docker" ;;
    esac
    [ "$pid" = host ] && why="${why:+$why,}pid"
    risky=""
    for cap in ${caps//,/ }; do
      case "${cap#CAP_}" in
        ALL|SYS_ADMIN|SYS_MODULE|SYS_PTRACE|SYS_RAWIO|DAC_READ_SEARCH) risky="${risky:+$risky+}${cap#CAP_}" ;;
      esac
    done
    [ -n "$risky" ] && why="${why:+$why,}caps:$risky"
    [ -n "$why" ] || continue
    name="${name#/}"
    config_warn risky warn cfg_risky "$name|$why" "$name may do much more than a container usually can ($why). Many apps need this, so hide the line if you trust this one."
  done < <(docker inspect -f '{{.Name}}|{{.HostConfig.Privileged}}|{{.HostConfig.PidMode}}|{{range .HostConfig.CapAdd}}{{.}},{{end}}|{{range .Mounts}}{{.Source}},{{end}}' $ids 2>/dev/null)
  return 0
}

config_done() {
  [ "$CONFIG_FOUND" -eq 0 ] && add config settings pass cfg_ok "" "Nothing in the settings FireSquire looks at needs a change."
  return 0
}
