"use strict";

const extensionLab = (() => {
  const names = {orientation: "缝隙与条纹", imaging: "各级中的图像"};
  const duration = 15;
  const watched = draft.extensionWatched ??= {};
  const completed = key => watched[key] === duration;
  let selected = completed("orientation") && !completed("imaging") ? "imaging" : "orientation";
  let elapsed = watched[selected] || 0;
  let playing = false;
  let lastTick = 0;
  let frame = 0;
  const orderNumbers = [-2, -1, 0, 1, 2];
  const orderText = ["−2", "−1", "0", "+1", "+2"];
  const radians = degrees => degrees * Math.PI / 180;
  const wavelength = 0.532; // micrometres
  let localImage = "";

  function svg(tag, attributes, parent, label) {
    const element = document.createElementNS("http://www.w3.org/2000/svg", tag);
    for (const [name, value] of Object.entries(attributes)) element.setAttribute(name, value);
    if (label !== undefined) element.textContent = label;
    parent.append(element);
    return element;
  }

  const axis = svg("line", {stroke: "#edcb84", "stroke-dasharray": "4 4"}, by("orientationOrders"));
  const slitImages = [], imageCopies = [];
  orderNumbers.forEach((order, i) => {
    const brightness = [0.42, 0.76, 1, 0.76, 0.42][i];
    const slit = svg("g", {}, by("orientationOrders"));
    svg("rect", {x: -2, y: -11, width: 4, height: 22, fill: "#96ffaf", opacity: brightness}, slit);
    svg("text", {x: 5, y: -5}, slit, orderText[i]);
    slitImages.push(slit);
    const copy = svg("use", {href: "#extMotif", opacity: brightness}, by("imageOrders"));
    const label = ["负二级", "负一级", "零级", "正一级", "正二级"][i];
    svg("text", {x: 407, y: 186 - order*48}, by("imageOrderLabels"), label);
    imageCopies.push(copy);
    const imageY = 181 - order*48;
    const orderRays = svg("g", {fill: "none", stroke: "#89cbb3", "stroke-width": 1.2, opacity: brightness}, by("imageOrderRays"));
    svg("path", {d: `M101 174 L188 174 L278 ${imageY-15} L392 ${imageY}`}, orderRays);
    svg("path", {d: `M101 188 L188 188 L278 ${imageY+15} L392 ${imageY}`}, orderRays);
  });

  function setMotif() {
    const motif = by("extMotif");
    motif.replaceChildren();
    if (by("imagePreset").value === "local" && localImage) {
      svg("image", {href: localImage, x: -27, y: -27, width: 54, height: 54}, motif);
      return;
    }
    const flag = by("imagePreset").value === "flag";
    const path = flag
      ? "M-19 24V-24 M-18-21 Q-6-31 5-21 T24-21 V2 Q14 10 3 2 T-18 2"
      : "M-18 23V3 Q-18-13 -2-13 H19 M6-26 20-13 6 0";
    svg("path", {d: path, fill: "none", stroke: "#a6ffb9", "stroke-width": 6,
      "stroke-linejoin": "round", "stroke-linecap": "round"}, motif);
  }

  function renderOrientation() {
    const rotation = Number(by("grooveAngle").value);
    const incidence = Number(by("incidenceAngle").value);
    by("grooveValue").value = rotation + "°";
    by("incidenceValue").value = incidence.toFixed(1) + "°";
    by("grooveDisk").setAttribute("transform", "rotate(" + (-rotation) + ")");
    by("incidenceRay").setAttribute("transform", "rotate(" + (-incidence * 4) + " 110 149)");
    // In transverse direction-cosine coordinates the grating adds mλ/d along its periodic axis.
    const scale = 850, cx = 175 + scale * Math.sin(radians(incidence)), cy = 112;
    const dx = scale * wavelength / 12 * Math.cos(radians(rotation));
    const dy = -scale * wavelength / 12 * Math.sin(radians(rotation));
    for (const [attr, value] of Object.entries({x1: cx-2.45*dx, y1: cy-2.45*dy, x2: cx+2.45*dx, y2: cy+2.45*dy})) {
      axis.setAttribute(attr, value);
    }
    slitImages.forEach((group, i) => group.setAttribute("transform",
      "translate(" + (cx + orderNumbers[i]*dx) + " " + (cy + orderNumbers[i]*dy) + ")"));
    by("orientationCaption").textContent = playing
      ? (elapsed < 4 ? "先看零级与正、负一级。竖直入口狭缝的像都是短竖线，中心沿金色虚线排开。"
        : elapsed < 9 ? "保持正入射，只转光栅。比较金色虚线与光栅缝隙的夹角。"
        : "固定光栅，改变水平入射角。以十字线为参照，追踪零级和两侧亮纹。")
      : "金色虚线连接各级中心。拖动两个滑块，分别观察排列方向和零级位置。";
  }

  function renderImaging(time = duration) {
    const arrival = Math.min(1, time/4);
    const spread = Math.max(0, Math.min(1, (time-4)/6));
    const restoredInput = Math.max(0, Math.min(1, time-4));
    const input = by("inputImage");
    const inputX = time < 4 ? 63 + 137*arrival : 63;
    input.setAttribute("transform", "translate(" + inputX + " 181)");
    input.setAttribute("opacity", time < 4 ? 1 : restoredInput);
    by("imageOrderLabels").setAttribute("opacity", spread);
    const x = 200 + 190*spread;
    imageCopies.forEach((copy, i) => {
      const y = 181 - orderNumbers[i]*48*spread;
      copy.setAttribute("transform", "translate(" + x + " " + y + ")");
    });
    by("imageOrderRays").setAttribute("opacity", spread);
    by("imageOrders").setAttribute("opacity", Math.min(1, 4*spread));
  }

  function applyTour() {
    const ramp = (start, length) => Math.max(0, Math.min(1, (elapsed-start)/length));
    if (selected === "orientation") {
      by("grooveAngle").value = Math.round(65*ramp(4, 4));
      by("incidenceAngle").value = (4*ramp(9, 4)).toFixed(1);
      renderOrientation();
    } else {
      renderImaging(elapsed);
    }
  }

  const choices = {orientation: by("chooseOrientation"), imaging: by("chooseImaging")};
  function updateControls() {
    for (const key of Object.keys(names)) {
      choices[key].setAttribute("aria-pressed", String(key === selected));
      choices[key].textContent = names[key] + (completed(key) ? " ✓" : "");
      by(key + "Panel").hidden = by(key + "Notes").hidden = key !== selected;
    }
    by("extensionCount").textContent = "已看完 " + Object.keys(names).filter(completed).length + " / 2 段";
    by("extensionPlay").textContent = playing ? "暂停" : elapsed >= duration ? "重播演示" : elapsed > 0 ? "继续播放" : "播放演示";
    for (const input of by(selected + "Panel").querySelectorAll("input, select")) input.disabled = playing;
    by("extensionProgress").value = elapsed;
    by("extensionTime").textContent = Math.floor(elapsed) + " / " + duration + " 秒";
  }

  function remember() {
    const seconds = elapsed === duration ? duration : Math.floor(elapsed);
    if (seconds > (watched[selected] || 0)) {
      watched[selected] = seconds;
      save();
    }
  }

  function pause() {
    if (!playing) return;
    cancelAnimationFrame(frame);
    playing = false;
    remember();
    updateControls();
  }

  function tick(now) {
    if (!playing) return;
    if (document.hidden || by("extension").hidden) { pause(); return; }
    if (now-lastTick >= 90) {
      elapsed = Math.min(duration, elapsed + Math.min(now-lastTick, 250)/1000);
      lastTick = now;
      applyTour();
      if (elapsed >= duration) {
        pause();
        updatePrintGate();
        return;
      }
      remember();
      by("extensionProgress").value = elapsed;
      by("extensionTime").textContent = Math.floor(elapsed) + " / " + duration + " 秒";
    }
    frame = requestAnimationFrame(tick);
  }

  function select(key) {
    pause();
    selected = key;
    const controls = by("extensionPlayback");
    if (key === "imaging") by("imagingScene").before(controls);
    else by("imagingPanel").after(controls);
    elapsed = watched[key] || 0;
    if (elapsed) applyTour();
    updateControls();
  }
  for (const [key, button] of Object.entries(choices)) button.onclick = () => select(key);
  by("extensionPlay").onclick = () => {
    if (playing) { pause(); return; }
    if (elapsed >= duration) elapsed = 0;
    playing = true;
    const scene = by(selected + "Scene");
    const rect = scene.getBoundingClientRect();
    if (rect.bottom < 110 || rect.top > innerHeight - 60) scene.scrollIntoView({block: "center"});
    applyTour();
    updateControls();
    lastTick = performance.now();
    frame = requestAnimationFrame(tick);
  };
  const visibility = new IntersectionObserver(entries => {
    for (const entry of entries) {
      if (playing && entry.target === by(selected + "Scene") && !entry.isIntersecting) pause();
    }
  });
  for (const key of Object.keys(names)) visibility.observe(by(key + "Scene"));
  document.addEventListener("visibilitychange", () => { if (document.hidden) pause(); });
  window.addEventListener("pagehide", pause);
  by("grooveAngle").oninput = by("incidenceAngle").oninput = renderOrientation;
  by("imagePreset").onchange = setMotif;
  by("extensionImage").onchange = async event => {
    const picker = event.target, file = picker.files[0];
    if (!file) return;
    try {
      if (!["image/png","image/jpeg","image/webp"].includes(file.type) || file.size > 15e6) {
        throw Error("请选择 15 MB 以内的 JPG、PNG 或 WebP 图片。");
      }
      const bitmap = await createImageBitmap(file);
      const canvas = document.createElement("canvas");
      const ratio = Math.min(1, 128 / Math.max(bitmap.width, bitmap.height));
      canvas.width = Math.max(1, Math.round(ratio * bitmap.width));
      canvas.height = Math.max(1, Math.round(ratio * bitmap.height));
      const context = canvas.getContext("2d");
      context.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
      bitmap.close();
      if (picker.files[0] !== file) return;
      localImage = canvas.toDataURL();
      by("localImageOption").hidden = false;
      by("imagePreset").value = "local";
      setMotif();
      by("extensionImageStatus").textContent = "已载入「" + file.name + "」。图片仅在当前页面显示。";
    } catch (error) {
      if (picker.files[0] === file) by("extensionImageStatus").textContent = error.name === "Error" ? error.message : "无法读取图片，请重新选择。";
    }
  };
  by("extensionDiscussion").value = draft.extensionDiscussion || "";
  by("extensionDiscussion").oninput = () => {
    draft.extensionDiscussion = by("extensionDiscussion").value;
    save();
  };
  setMotif();
  renderOrientation();
  renderImaging();
  select(selected);
  return {names, duration, completed, pause, select};
})();
