/* ============================================================
   TIDE16 Remote — CONTROL page logic
   ============================================================ */

(function () {
  "use strict";

  const tide = new Tide16Client();

  const el = (id) => document.getElementById(id);
  const connDot = el("connDot");
  const connLabel = el("connLabel");
  const ipLabel = el("ipLabel");
  const statusLabel = el("statusLabel");
  const toastEl = el("toast");

  let toastTimer = null;
  function toast(msg, isErr) {
    toastEl.textContent = msg;
    toastEl.classList.toggle("err", !!isErr);
    toastEl.classList.add("show");
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => toastEl.classList.remove("show"), 2200);
  }

  /* ---------- connection state ---------- */

  tide.addEventListener("connecting", () => {
    connDot.className = "conn-dot";
    connLabel.textContent = "CONNECTING";
  });
  tide.addEventListener("connected", () => {
    connDot.className = "conn-dot up";
    connLabel.textContent = "ONLINE";
    refreshAll();
  });
  tide.addEventListener("disconnected", () => {
    connDot.className = "conn-dot down";
    connLabel.textContent = "OFFLINE";
  });
  tide.addEventListener("error", () => {
    connDot.className = "conn-dot down";
    connLabel.textContent = "ERROR";
  });

  /* ---------- source names / grid ---------- */

  const SOURCE_ORDER = ["hdmi1", "hdmi2", "hdmi3", "arc_earc", "spdif1", "spdif2",
                         "toslink1", "toslink2", "xlr", "rca", "usb", "bluetooth"];

  let sourceNames = {};
  let hiddenSources = {};
  let currentSource = null;

  function renderSourceGrid() {
    const grid = el("sourceGrid");
    grid.innerHTML = "";
    SOURCE_ORDER.forEach((id) => {
      if (hiddenSources[id]) return;
      const name = sourceNames[id] || id.toUpperCase();
      const btn = document.createElement("button");
      btn.className = "pill-btn" + (id === currentSource ? " active" : "");
      btn.innerHTML = `<span>${name}</span>`;
      btn.addEventListener("click", async () => {
        try {
          await tide.setSource(id);
          toast(`Source → ${name}`);
        } catch (e) {
          toast("Failed to switch source", true);
        }
      });
      grid.appendChild(btn);
    });
  }

  /* ---------- presets ---------- */

  let currentPresetIndex = null;

  function renderPresetGrid(presets) {
    const grid = el("presetGrid");
    grid.innerHTML = "";
    presets.forEach((p) => {
      const btn = document.createElement("button");
      const isActive = String(p.id) === String(currentPresetIndex);
      btn.className = "pill-btn" + (isActive ? " active" : "");
      btn.innerHTML = `<span>${p.name || "Preset " + p.id}</span><span class="idx">${p.id}</span>`;
      btn.addEventListener("click", async () => {
        try {
          await tide.setPreset(Number(p.id));
          toast(`Preset → ${p.name || p.id}`);
        } catch (e) {
          toast("Failed to load preset", true);
        }
      });
      grid.appendChild(btn);
    });
  }

  /* ---------- scenes ---------- */

  function renderSceneGrid(scenes) {
    const grid = el("sceneGrid");
    grid.innerHTML = "";
    Object.keys(scenes).forEach((key) => {
      const scene = scenes[key];
      const btn = document.createElement("button");
      btn.className = "pill-btn";
      const label = sourceNames[scene.source] || scene.source || ("Scene " + key);
      btn.innerHTML = `<span>${label}</span><span class="idx">${key}</span>`;
      btn.addEventListener("click", async () => {
        try {
          await tide.setScene(Number(key));
          toast(`Scene ${key} recalled`);
        } catch (e) {
          toast("Failed to recall scene", true);
        }
      });
      grid.appendChild(btn);
    });
  }

  /* ---------- volume ---------- */

  const volSlider = el("volSlider");
  const volDbReadout = el("volDbReadout");
  const muteBtn = el("muteBtn");
  let sliderDragging = false;

  function paintVolume(db) {
    volDbReadout.textContent = (db <= -60 ? "-∞" : db.toFixed(1)) + " dB";
    if (!sliderDragging) volSlider.value = String(db);
  }

  volSlider.addEventListener("input", () => { sliderDragging = true; });
  volSlider.addEventListener("change", async () => {
    const val = parseFloat(volSlider.value);
    try {
      await tide.setVolumeDb(val);
    } catch (e) {
      toast("Volume set failed", true);
    }
    sliderDragging = false;
  });

  muteBtn.addEventListener("click", async () => {
    const pressed = muteBtn.getAttribute("aria-pressed") === "true";
    try {
      await tide.setMute(!pressed);
    } catch (e) {
      toast("Mute toggle failed", true);
    }
  });

  /* ---------- dirac ---------- */

  const diracButtons = {
    enabled: el("diracEnabled"),
    gain: el("diracGain"),
    delay: el("diracDelay"),
  };

  function paintDirac(state) {
    Object.keys(diracButtons).forEach((k) => {
      diracButtons[k].classList.toggle("on", !!state[k]);
    });
  }

  Object.keys(diracButtons).forEach((k) => {
    diracButtons[k].addEventListener("click", async () => {
      const isOn = diracButtons[k].classList.contains("on");
      try {
        await tide.setDiracState({ [k]: !isOn });
      } catch (e) {
        toast("Dirac update failed", true);
      }
    });
  });

  /* ---------- bluetooth ---------- */

  el("btPairBtn").addEventListener("click", async () => {
    try {
      await tide.setBtPairingMode();
      toast("Bluetooth pairing mode active");
    } catch (e) {
      toast("Could not enter pairing mode", true);
    }
  });

  function paintBluetooth(data) {
    const statusEl = el("btStatus");
    statusEl.textContent = data.paired ? "PAIRED" : "NOT PAIRED";
    statusEl.classList.toggle("paired", !!data.paired);
    const track = el("btTrack");
    if (data.music && data.music.playing) {
      track.textContent = `${data.music.title || "—"} — ${data.music.artist || "—"}`;
    } else {
      track.textContent = "";
    }
  }

  /* ---------- meter ---------- */

  let meterBars = [];
  function ensureMeterBars(count) {
    const rack = el("meterRack");
    if (meterBars.length === count) return;
    rack.innerHTML = "";
    meterBars = [];
    for (let i = 0; i < count; i++) {
      const col = document.createElement("div");
      col.className = "meter-bar-col";
      const fill = document.createElement("div");
      fill.className = "meter-bar-fill";
      col.appendChild(fill);
      rack.appendChild(col);
      meterBars.push(fill);
    }
  }
  function paintMeter(outArr) {
    ensureMeterBars(outArr.length);
    outArr.forEach((c, i) => {
      // c.val is linear RMS amplitude (0.0–1.0 full scale). Measured real
      // program material on this unit runs roughly -55 to -80dB even on
      // active channels, so the floor needs to sit well below typical
      // "textbook" VU conventions. -80dB floor + cube-root curve keeps
      // normal content clearly visible while still reserving headroom
      // near 100% for genuinely loud peaks.
      const db = c.val > 0 ? 20 * Math.log10(c.val) : -100;
      const floor = -80;
      const raw = Math.max(0, Math.min(1, (db + Math.abs(floor)) / Math.abs(floor)));
      const pct = Math.max(2, Math.min(100, Math.pow(raw, 1 / 3) * 100));
      if (meterBars[i]) meterBars[i].style.height = pct + "%";
    });
  }

  /* ---------- now playing strip ---------- */

  function paintNowSource(id) {
    currentSource = id;
    el("nowSource").textContent = sourceNames[id] || id || "—";
    renderSourceGrid();
  }

  function paintNowPreset(index, name) {
    currentPresetIndex = index;
    el("nowPreset").textContent = name || ("#" + index);
  }

  function paintStream(props) {
    const fmt = props.decoder_stream_src_format || props.decoder_type || "—";
    el("nowDecoder").textContent = fmt || "—";
  }

  function paintDiracSummary(state) {
    el("nowDirac").textContent = state.enabled ? `SLOT ${state.selected_slot}` : "BYPASSED";
  }

  /* ---------- notifications (live sync) ---------- */

  tide.addEventListener("notif:volume_change_db", (e) => paintVolume(e.detail.value));
  tide.addEventListener("notif:mute_change", (e) => {
    const on = !!e.detail.value;
    muteBtn.setAttribute("aria-pressed", String(on));
  });
  tide.addEventListener("notif:source_change", (e) => paintNowSource(e.detail.value));
  tide.addEventListener("notif:preset_change", (e) => paintNowPreset(e.detail.index, e.detail.name));
  tide.addEventListener("notif:dirac_state", (e) => { paintDirac(e.detail.value); paintDiracSummary(e.detail.value); });
  tide.addEventListener("notif:stream_changes", (e) => paintStream(e.detail.data));
  tide.addEventListener("notif:bluetooth_status", (e) => paintBluetooth(e.detail.data));
  tide.addEventListener("notif:source_names_change", (e) => {
    sourceNames = e.detail.data;
    renderSourceGrid();
  });
  tide.addEventListener("notif:coordinator_status", (e) => {
    statusLabel.textContent = e.detail.value.toUpperCase();
  });

  /* ---------- system buttons ---------- */

  el("rebootBtn").addEventListener("click", async () => {
    if (!confirm("Reboot the Tide16?")) return;
    try {
      await tide.reboot("manual reboot from remote");
      toast("Rebooting…");
    } catch (e) { toast("Reboot failed", true); }
  });
  el("shutdownBtn").addEventListener("click", async () => {
    if (!confirm("Shut down the Tide16?")) return;
    try {
      await tide.shutdown();
      toast("Shutting down…");
    } catch (e) { toast("Shutdown failed", true); }
  });

  /* ---------- initial load ---------- */

  async function refreshAll() {
    try {
      const [names, hidden, vol, mute, src, presets, presetIdx, dirac, ip, bt] = await Promise.all([
        tide.getSourceNames(), tide.getHiddenSources(), tide.getVolumeDb(), tide.getMute(),
        tide.getSource(), tide.getAllPresets(), tide.getCurrentPresetIndex(),
        tide.getDiracState(), tide.getIp(), tide.getBluetoothStatus(),
      ]);
      sourceNames = names.data || {};
      hiddenSources = hidden.data || {};
      paintVolume(vol.data);
      muteBtn.setAttribute("aria-pressed", String(!!mute.data));
      paintNowSource(src.data);
      renderPresetGrid(presets.data || []);
      const activePreset = (presets.data || []).find(p => String(p.id) === String(presetIdx.data));
      paintNowPreset(presetIdx.data, activePreset && activePreset.name);
      paintDirac(dirac.data);
      paintDiracSummary(dirac.data);
      ipLabel.textContent = (ip.data && ip.data.wired) || "—";
      paintBluetooth(bt.data);

      const scenes = await tide.getAllScenes();
      renderSceneGrid(scenes.data || {});

      const stream = await tide.getStreamProperties();
      paintStream(stream.data || {});

      const coord = await tide.getCoordinatorStatus();
      statusLabel.textContent = (coord.data || "").toUpperCase();
    } catch (e) {
      toast("Some data failed to load", true);
    }

    pollMeter();
  }

  let meterTimer = null;
  function pollMeter() {
    clearTimeout(meterTimer);
    async function loop() {
      if (!tide.connected) return;
      try {
        const rms = await tide.getRmsBlock();
        if (rms.data && rms.data.out) paintMeter(rms.data.out);
      } catch (e) { /* ignore transient */ }
      meterTimer = setTimeout(loop, 200);
    }
    loop();
  }

  tide16WireHostDrawer(tide);
  tide.connect();
})();
