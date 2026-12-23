# What hangs on the storage, for firesquire-check.sh: the Docker networks the
# containers need, and which running containers and VMs stop when a pool or an
# array disk goes away. The engine sources this file after firesquire-more.sh
# and brings add(), have(), plural() and ini_get(), and FS_MOUNTS and
# FS_DISKS_INI from firesquire-health.sh.
# shellcheck shell=bash

FS_MNT="${FS_MNT:-/mnt}"
FS_DOMAIN_CFG="${FS_DOMAIN_CFG:-/boot/config/domain.cfg}"
FS_AUTOSTART="${FS_AUTOSTART:-/var/lib/docker/unraid-autostart}"

# autostarts says whether Unraid starts a container at boot.
autostarts() { awk -v n="$1" '$1 == n { found = 1 } END { exit !found }' "$FS_AUTOSTART" 2>/dev/null; }

# impact_networks warns about containers on a network that no longer exists,
# stopped ones included: Docker refuses to start them, also after a reboot.
# A container that borrows the network of another one needs that one to be
# there, and to start at boot when it does.
impact_networks() {
  have docker && docker info >/dev/null 2>&1 || return 0
  local have_nets missing="" via="" nvia=0 name mode net nets seen known provider
  have_nets=" $(docker network ls --format '{{.Name}}' 2>/dev/null | tr '\n' ' ') "
  known="$(docker ps -a --no-trunc --format '{{.ID}} {{.Names}}' 2>/dev/null)"
  while read -r name mode nets; do
    [ -n "$name" ] || continue
    name="${name#/}"
    case "$mode" in
      container:*)
        provider="$(awk -v p="${mode#container:}" 'index($1, p) == 1 || $2 == p { print $2; exit }' <<< "$known")"
        if [ -z "$provider" ] || { autostarts "$name" && ! autostarts "$provider"; }; then
          via="$via $name:${provider:-${mode#container:}}"; nvia=$((nvia + 1))
        fi ;;
    esac
    seen=" "
    for net in $mode $nets; do
      case "$net" in default|bridge|host|none|container:*) continue ;; esac
      case "$seen" in *" $net "*) continue ;; esac
      seen="$seen$net "
      case "$have_nets" in *" $net "*) ;; *) missing="$missing $name:$net" ;; esac
    done
  done < <(docker inspect -f '{{.Name}} {{.HostConfig.NetworkMode}} {{range $k, $v := .NetworkSettings.Networks}}{{$k}} {{end}}' $(docker ps -aq 2>/dev/null) 2>/dev/null)
  missing="${missing//|/ }"
  if [ -n "$missing" ]; then
    local n; n=$(wc -w <<< "$missing")
    add warning nets warn nets_missing "$missing|$n" "$(plural "$n" 'A container uses a Docker network that is gone' 'Containers use Docker networks that are gone') (won't start after reboot):$missing"
  else
    add warning nets pass nets_ok "" "Every Docker network the containers use exists."
  fi
  if [ "$nvia" -gt 0 ]; then
    via="${via//|/ }"
    add warning nets_via warn nets_via "$via|$nvia" "$(plural "$nvia" 'A container borrows the network of a container that is gone or does not start at boot' 'Containers borrow the network of containers that are gone or do not start at boot') (won't start after reboot):$via"
  fi
}

# impact_ports warns when two containers that run or start at boot want the
# same host port: the second one to start fails. Only bridge networks publish
# ports; a container with its own address on br0 has the port to itself.
impact_ports() {
  have docker && docker info >/dev/null 2>&1 || return 0
  local bridges clash n
  bridges=" default $(docker network ls --format '{{.Name}} {{.Driver}}' 2>/dev/null | awk '$2 == "bridge" { printf "%s ", $1 }')"
  clash="$(docker inspect -f '{{.Name}} {{.State.Running}} {{.HostConfig.NetworkMode}} {{range $p, $b := .HostConfig.PortBindings}}{{range $b}}{{$p}}@{{.HostIp}}@{{.HostPort}} {{end}}{{end}}' $(docker ps -aq 2>/dev/null) 2>/dev/null |
    while read -r name running mode binds; do
      name="${name#/}"
      case "$bridges" in *" $mode "*) ;; *) continue ;; esac
      [ "$running" = true ] || autostarts "$name" || continue
      for b in $binds; do printf '%s %s\n' "$name" "$b"; done
    done | awk '
      { split($2, f, "@"); proto = f[1]; sub(/^[^\/]*\//, "", proto); port = f[3]; ip = f[2]
        if (port == "") next
        if (ip == "0.0.0.0" || ip == "::") ip = ""
        k = port "/" proto; c = cnt[k]++; who[k, c] = $1; at[k, c] = ip }
      END {
        for (k in cnt) for (i = 0; i < cnt[k]; i++) for (j = i + 1; j < cnt[k]; j++) {
          if (who[k, i] == who[k, j] || (at[k, i] != "" && at[k, j] != "" && at[k, i] != at[k, j])) continue
          a = who[k, i]; b = who[k, j]; if (b < a) { t = a; a = b; b = t }
          print a "+" b ":" k
        }
      }' | sort -u | tr '\n' ' ')"
  clash="${clash% }"; clash="${clash//|/ }"
  if [ -n "$clash" ]; then
    n=$(wc -w <<< "$clash")
    add warning ports warn ports_clash " $clash|$n" "$(plural "$n" 'Two containers want the same host port' 'Containers want the same host ports'), so one of them won't start after reboot: $clash"
  else
    add warning ports pass ports_ok "" "No two containers want the same host port."
  fi
}

# impact_mounted says whether a pool, an array disk or the user shares are mounted.
impact_mounted() { awk -v m="$FS_MNT/$1" '$2 == m { found = 1 } END { exit !found }' "$FS_MOUNTS" 2>/dev/null; }

# impact_paths warns about paths under /mnt that containers, stopped ones
# included, and VM disks and ISOs point to and that are not there. A path on a
# pool that is not mounted is told apart, since there the folder is not lost.
impact_paths() {
  local missing="" nmissing=0 gone="" ngone=0 units="" cid cname vm src u
  add_path() {
    case "$2" in "$FS_MNT"/*) ;; *) return ;; esac
    [ -e "$2" ] && return
    u="${2#"$FS_MNT"/}"; u="${u%%/*}"; [ "$u" = user0 ] && u=user
    if impact_mounted "$u"; then
      missing="$missing $1:$2"; nmissing=$((nmissing + 1))
    else
      gone="$gone $1:$2"; ngone=$((ngone + 1)); units="$(impact_join "$units" "$u")"
    fi
  }
  local looked=0
  if have docker && docker info >/dev/null 2>&1; then
    looked=1
    for cid in $(docker ps -aq 2>/dev/null); do
      cname="$(docker inspect -f '{{.Name}}' "$cid" 2>/dev/null)"; cname="${cname#/}"
      while IFS= read -r src; do add_path "$cname" "$src"; done < <(docker inspect -f '{{range .Mounts}}{{println .Source}}{{end}}' "$cid" 2>/dev/null)
    done
  fi
  if have virsh && libvirt_up; then
    looked=1
    while IFS= read -r vm; do
      [ -n "$vm" ] || continue
      while IFS= read -r src; do add_path "$vm" "$src"; done < <(virsh domblklist --details "$vm" 2>/dev/null | awk '$1 == "file" { sub(/^[ \t]*file[ \t]+[^ \t]+[ \t]+[^ \t]+[ \t]+/, ""); print }')
    done < <(virsh list --all --name 2>/dev/null)
  fi
  [ "$looked" -eq 1 ] || return 0
  missing="${missing//|/ }"; gone="${gone//|/ }"
  if [ "$nmissing" -gt 0 ]; then
    add warning binds warn binds_missing "$missing|$nmissing" "$(plural "$nmissing" 'A path a container or VM uses is missing' 'Paths containers and VMs use are missing') (won't start cleanly after reboot):$missing"
  fi
  if [ "$ngone" -gt 0 ]; then
    add warning binds_pool warn binds_pool "$gone|$ngone|$units" "$units $(plural "$ngone" 'is not mounted, so this path is missing' 'is not mounted, so these paths are missing'):$gone"
  fi
  if [ "$nmissing" -eq 0 ] && [ "$ngone" -eq 0 ]; then
    add warning binds pass binds_ok "" "Every path under /mnt that containers and VMs use exists."
  fi
}

# impact_units lists the pools and array disks mounted under /mnt.
impact_units() {
  awk -v m="$FS_MNT/" 'index($2, m) == 1 { n = substr($2, length(m) + 1); if (n !~ /\// && n !~ /^(user|user0|disks|remotes|addons|rootshare)$/) print n }' "$FS_MOUNTS" 2>/dev/null | sort -u
}

# impact_where prints the units a path lives on. A path in a user share lives
# on every unit that holds a folder of that share, all of /mnt/user on all.
impact_where() {
  local p="$1" rel share u
  case "$p" in
    "$FS_MNT"/user|"$FS_MNT"/user/*|"$FS_MNT"/user0|"$FS_MNT"/user0/*)
      rel="${p#"$FS_MNT"/}"; rel="${rel#user0}"; rel="${rel#user}"; rel="${rel#/}"; share="${rel%%/*}"
      for u in $IMPACT_UNITS; do
        if [ -z "$share" ] || [ -e "$FS_MNT/$u/$share" ]; then printf '%s\n' "$u"; fi
      done ;;
    "$FS_MNT"/*)
      rel="${p#"$FS_MNT"/}"; u="${rel%%/*}"
      case " $IMPACT_UNITS " in *" $u "*) printf '%s\n' "$u" ;; esac ;;
  esac
}

# impact_join adds a name to a ", " list once.
impact_join() {
  case ", $1, " in *", $2, "*) printf '%s' "$1" ;; *) printf '%s' "${1:+$1, }$2" ;; esac
}

# impact_map adds one line per pool, and per array disk without parity, with
# the running containers and VMs that stop with it, pools with most on them
# first. docker.img or libvirt.img on a unit takes all of them along.
impact_map() {
  IMPACT_UNITS="$(impact_units | tr '\n' ' ')"
  [ -n "${IMPACT_UNITS// }" ] || return 0
  declare -A CT=() VM=() DK=() LV=()
  local u cid name src vm all_ct="" all_vm="" parity=0 ndisks=0

  if have docker && docker info >/dev/null 2>&1; then
    for u in $(impact_where "$(ini_get DOCKER_IMAGE_FILE "$FS_DOCKER_CFG")"); do DK[$u]=1; done
    for cid in $(docker ps -q 2>/dev/null); do
      name="$(docker inspect -f '{{.Name}}' "$cid" 2>/dev/null)"; name="${name#/}"
      [ -n "$name" ] || continue
      all_ct="$(impact_join "$all_ct" "$name")"
      while IFS= read -r src; do
        [ -n "$src" ] || continue
        for u in $(impact_where "$src"); do CT[$u]="$(impact_join "${CT[$u]:-}" "$name")"; done
      done < <(docker inspect -f '{{range .Mounts}}{{println .Source}}{{end}}' "$cid" 2>/dev/null)
    done
  fi

  if have virsh && libvirt_up; then
    for u in $(impact_where "$(ini_get IMAGE_FILE "$FS_DOMAIN_CFG")"); do LV[$u]=1; done
    while IFS= read -r vm; do
      [ -n "$vm" ] || continue
      all_vm="$(impact_join "$all_vm" "$vm")"
      while IFS= read -r src; do
        for u in $(impact_where "$src"); do VM[$u]="$(impact_join "${VM[$u]:-}" "$vm")"; done
      done < <(virsh domblklist --details "$vm" 2>/dev/null | awk '$1 == "file" { sub(/^[ \t]*file[ \t]+[^ \t]+[ \t]+[^ \t]+[ \t]+/, ""); print }')
    done < <(virsh list --name 2>/dev/null)
  fi

  awk '/^\[/ { p = 0 } /^name="parity2?"/ { p = 1 } p && /^status="DISK_OK"/ { found = 1 } END { exit !found }' "$FS_DISKS_INI" 2>/dev/null && parity=1
  declare -A SAFE=()
  while read -r u prof; do SAFE[$u]="$prof"; done < <(awk '
    function val(   v) { v = $0; sub(/^[^=]*="?/, "", v); sub(/"?\r?$/, "", v); return v }
    function flush() { if (n != "" && d + 0 > 1 && f ~ /^(raid1|raid1c3|raid1c4|raid10|raid5|raid6|mirror|raidz[123]?)$/) print n, f }
    /^\[/ { flush(); n = ""; f = ""; d = "" }
    /^name=/ { n = val() } /^fsProfile=/ { f = val() } /^devices=/ { d = val() }
    END { flush() }' "$FS_DISKS_INI" 2>/dev/null)

  local rows="" kind cts vms nc nv
  for u in $IMPACT_UNITS; do
    kind=pool
    case "$u" in disk[0-9]*) kind=disk; ndisks=$((ndisks + 1)); [ "$parity" -eq 1 ] && continue ;; esac
    if [ -n "${DK[$u]:-}" ]; then cts="$all_ct"; else cts="${CT[$u]:-}"; fi
    if [ -n "${LV[$u]:-}" ]; then vms="$all_vm"; else vms="${VM[$u]:-}"; fi
    nc=0; [ -n "$cts" ] && nc=$(awk -F', ' '{ print NF }' <<< "$cts")
    nv=0; [ -n "$vms" ] && nv=$(awk -F', ' '{ print NF }' <<< "$vms")
    rows="$rows$([ "$kind" = pool ] && echo 0 || echo 1)"$'\x1f'"$((nc + nv))"$'\x1f'"$u"$'\x1f'"$kind"$'\x1f'"$cts"$'\x1f'"$vms"$'\x1f'"$nc"$'\x1f'"$nv"$'\x1f'"${DK[$u]:-0}"$'\x1f'"${LV[$u]:-0}"$'\x1f'"${SAFE[$u]:-}"$'\n'
  done

  local _o _t msg safe
  while IFS=$'\x1f' read -r _o _t u kind cts vms nc nv dk lv safe; do
    [ -n "$u" ] || continue
    if [ "$((nc + nv))" -eq 0 ]; then
      msg="If $u goes away, nothing that runs now stops."
    else
      msg="If $u goes away, these stop:"
      [ "$nc" -gt 0 ] && msg="$msg $nc $(plural "$nc" container containers) ($cts)"
      [ "$nc" -gt 0 ] && [ "$nv" -gt 0 ] && msg="$msg and"
      [ "$nv" -gt 0 ] && msg="$msg $nv $(plural "$nv" VM VMs) ($vms)"
      msg="$msg."
    fi
    [ -n "$safe" ] && msg="$msg It rides out a failed drive ($safe)."
    add impact impact info impact_unit "$u|$kind|$cts|$vms|$nc|$nv|$dk|$lv|$safe" "$msg"
  done < <(printf '%s' "$rows" | sort -t$'\x1f' -k1,1n -k2,2nr -k3,3)

  if [ "$parity" -eq 1 ] && [ "$ndisks" -gt 0 ]; then
    add impact impact info impact_parity "$ndisks" "$(plural "$ndisks" 'If the array disk fails' "If one of the $ndisks array disks fails"), parity stands in for it and nothing stops."
  fi
}
