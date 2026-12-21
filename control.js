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
    connLabel.textContent = "Connecting";
  });
  tide.addEventListener("connected", () => {
    connDot.className = "conn-dot up";
    connLabel.textContent = "Online";
    refreshAll();
  });
  tide.addEventListener("disconnected", () => {
    connDot.className = "conn-dot down";
    connLabel.textContent = "Offline";
  });
  tide.addEventListener("error", () => {
    connDot.className = "conn-dot down";
    connLabel.textContent = "Error";
  });

  /* ---------- source names / grid ---------- */

  const SOURCE_ORDER = ["hdmi1", "hdmi2", "hdmi3", "arc_earc", "spdif1", "spdif2",
                         "toslink1", "toslink2", "xlr", "rca", "usb", "bluetooth"];

  // Shown when the Tide16 has no name set for an input
  const SOURCE_LABELS = { hdmi1: "HDMI 1", hdmi2: "HDMI 2", hdmi3: "HDMI 3", arc_earc: "eARC",
                          spdif1: "S/PDIF 1", spdif2: "S/PDIF 2", toslink1: "Optical 1", toslink2: "Optical 2",
                          xlr: "XLR", rca: "RCA", usb: "USB", bluetooth: "Bluetooth" };
  const sourceLabel = (id) => sourceNames[id] || SOURCE_LABELS[id] || id;

  let sourceNames = {};
  let hiddenSources = {};
  let currentSource = null;

  function renderSourceGrid() {
    const grid = el("sourceGrid");
    grid.innerHTML = "";
    SOURCE_ORDER.forEach((id) => {
      if (hiddenSources[id]) return;
      const name = sourceLabel(id);
      const btn = document.createElement("button");
      btn.className = "pill-btn" + (id === currentSource ? " active" : "");
      btn.setAttribute("aria-pressed", String(id === currentSource));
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
  let presetList = [];

  function renderPresetGrid(presets) {
    presetList = presets;
    const grid = el("presetGrid");
    grid.innerHTML = "";
    presets.forEach((p) => {
      const btn = document.createElement("button");
      const isActive = String(p.id) === String(currentPresetIndex);
      btn.className = "pill-btn" + (isActive ? " active" : "");
      btn.setAttribute("aria-pressed", String(isActive));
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
    const keys = Object.keys(scenes);
    if (keys.length === 0) {
      const empty = document.createElement("p");
      empty.className = "empty-note";
      empty.textContent = "No scenes yet. Add one in Device Console.";
      grid.appendChild(empty);
      return;
    }
    keys.forEach((key) => {
      const scene = scenes[key];
      const btn = document.createElement("button");
      btn.className = "pill-btn";
      const label = scene.source ? sourceLabel(scene.source) : "Scene " + key;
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
  const volDownBtn = el("volDownBtn");
  const volUpBtn = el("volUpBtn");
  let sliderDragging = false;
  let sendDebounceTimer = null;

  function showVolume(db) {
    const text = db <= -60 ? "−∞" : db.toFixed(1).replace("-", "−");
    volDbReadout.innerHTML = `${text} <small>dB</small>`;
  }

  function paintVolume(db) {
    showVolume(db);
    if (!sliderDragging) volSlider.value = String(db);
  }

  async function sendVolume(val) {
    try {
      await tide.setVolumeDb(val);
    } catch (e) {
      toast("Volume set failed", true);
    }
  }

  // Update the readout immediately as the slider moves, and send the new
  // value with a short debounce so we're not flooding the API on every
  // pixel of drag movement, but the number on screen never lags behind
  // the thumb position.
  volSlider.addEventListener("input", () => {
    sliderDragging = true;
    const val = parseFloat(volSlider.value);
    showVolume(val);
    clearTimeout(sendDebounceTimer);
    sendDebounceTimer = setTimeout(() => sendVolume(val), 120);
  });
  volSlider.addEventListener("change", async () => {
    const val = parseFloat(volSlider.value);
    clearTimeout(sendDebounceTimer);
    await sendVolume(val);
    sliderDragging = false;
  });

  function nudgeVolume(deltaDb) {
    const current = parseFloat(volSlider.value);
    const next = Math.max(-60, Math.min(0, current + deltaDb));
    volSlider.value = String(next);
    showVolume(next);
    sendVolume(next);
  }
  if (volDownBtn) volDownBtn.addEventListener("click", () => nudgeVolume(-0.5));
  if (volUpBtn) volUpBtn.addEventListener("click", () => nudgeVolume(0.5));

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
  const diracLabels = {
    enabled: "Processing",
    gain: "Gain",
    delay: "Delay",
  };

  let currentSlot = null;
  const slotValueEl = el("slotValue");
  const slotDownBtn = el("slotDownBtn");
  const slotUpBtn = el("slotUpBtn");

  function paintDirac(state) {
    const processingOn = !!state.enabled;
    Object.keys(diracButtons).forEach((k) => {
      const btn = diracButtons[k];
      const isOn = !!state[k];
      btn.classList.toggle("on", isOn);
      btn.innerHTML = `${diracLabels[k]}<small>${isOn ? "On" : "Off"}</small>`;
      btn.setAttribute("aria-pressed", String(isOn));
      if (k !== "enabled") {
        btn.classList.toggle("uncertain", !processingOn);
      }
    });
    const note = el("diracNote");
    if (note) note.hidden = processingOn;

    if (typeof state.selected_slot === "number") {
      currentSlot = state.selected_slot;
      if (slotValueEl) slotValueEl.textContent = String(currentSlot);
    }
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

  async function changeSlot(delta) {
    if (currentSlot === null) {
      toast("Filter slot not known yet", true);
      return;
    }
    // No confirmed max slot count from the API — clamp only at 0 so this
    // works regardless of how many slots a given Tide16 actually has.
    // If the unit rejects an out-of-range slot it'll just report back its
    // real current slot on the next update, which we'll reflect here.
    const next = Math.max(0, currentSlot + delta);
    try {
      await tide.setDiracState({ selected_slot: next });
    } catch (e) {
      toast("Failed to change filter slot", true);
    }
  }
  if (slotDownBtn) slotDownBtn.addEventListener("click", () => changeSlot(-1));
  if (slotUpBtn) slotUpBtn.addEventListener("click", () => changeSlot(1));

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
    statusEl.textContent = data.paired ? "Paired" : "Not paired";
    statusEl.classList.toggle("paired", !!data.paired);
    const track = el("btTrack");
    if (data.music && data.music.playing) {
      track.textContent = `${data.music.title || "Unknown title"}, ${data.music.artist || "unknown artist"}`;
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
    el("nowSource").textContent = id ? sourceLabel(id) : "—";
    renderSourceGrid();
  }

  function paintNowPreset(index, name) {
    currentPresetIndex = index;
    el("nowPreset").textContent = name || ("#" + index);
    renderPresetGrid(presetList); // move the highlight to the new preset
  }

  // Self-detecting staleness check for decoder_stream_src_format.
  // Some units have been observed with this field stuck on one value across
  // genuinely different content, while decoder_type keeps updating correctly.
  // Track whether src_format is actually changing when decoder_type changes —
  // if frozen across a few consecutive real changes, fall back to decoder_type
  // for this unit going forward. Persisted in localStorage so the detection
  // doesn't have to be re-learned on every page reload.
  let srcFormatHistory = []; // { decoderType, srcFormat }
  let srcFormatDeemedStale = localStorage.getItem("tide16_srcfmt_stale") === "true";
  const STALE_CHECK_WINDOW = 3;

  function paintStream(props) {
    const decoderType = props.decoder_type || "";
    const srcFormat = props.decoder_stream_src_format || "";

    // The Tide16 fires frequent stream_changes notifications with blank
    // decoderType/srcFormat interleaved between real ones (buffering,
    // source switching, idle polling). Ignore blank values entirely for
    // staleness tracking — only genuine, non-empty decoder readings count
    // toward the history window, so a blip doesn't reset or corrupt it.
    if (!srcFormatDeemedStale && decoderType) {
      const last = srcFormatHistory[srcFormatHistory.length - 1];
      if (!last || last.decoderType !== decoderType) {
        srcFormatHistory.push({ decoderType, srcFormat });
        if (srcFormatHistory.length > STALE_CHECK_WINDOW) srcFormatHistory.shift();

        if (srcFormatHistory.length === STALE_CHECK_WINDOW) {
          const distinctDecoderTypes = new Set(srcFormatHistory.map(h => h.decoderType)).size;
          const distinctSrcFormats = new Set(srcFormatHistory.map(h => h.srcFormat)).size;
          // decoder_type genuinely changed across the window, but src_format
          // never did — that's the staleness signature.
          if (distinctDecoderTypes === STALE_CHECK_WINDOW && distinctSrcFormats === 1) {
            srcFormatDeemedStale = true;
            localStorage.setItem("tide16_srcfmt_stale", "true");
          }
        }
      }
    }

    const fmt = (srcFormatDeemedStale ? decoderType : (srcFormat || decoderType)) || "—";
    el("nowDecoder").textContent = fmt;
    if (srcFormatDeemedStale) {
      el("nowDecoder").title = "SRC Format appears stale on this unit — showing Decoder Type instead";
    } else {
      el("nowDecoder").removeAttribute("title");
    }
  }

  function paintDiracSummary(state) {
    el("nowDirac").textContent = state.enabled ? `Slot ${state.selected_slot}` : "Bypassed";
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
    statusLabel.textContent = e.detail.value.toLowerCase();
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
      statusLabel.textContent = (coord.data || "").toLowerCase();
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
  tide16WireThemeToggle();
  tide.connect();
})();
