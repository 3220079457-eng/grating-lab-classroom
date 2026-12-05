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
    const copy = svg("g", {}, by("imageOrders"));
    svg("use", {href: "#extMotif", transform: "scale(.50)", opacity: brightness}, copy);
    svg("text", {y: 35, "text-anchor": "middle"}, copy, orderText[i]);
    imageCopies.push(copy);
  });

  function setMotif() {
    const motif = by("extMotif");
    motif.replaceChildren();
    if (by("imagePreset").value === "local" && localImage) {
      svg("image", {href: localImage, x: -27, y: -27, width: 54, height: 54}, motif);
      return;
    }
    const path = by("imagePreset").value === "flag"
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

  function renderImaging() {
    const angle = Number(by("imageAngle").value), pitch = Number(by("imagePitch").value);
    by("imageAngleValue").value = angle + "°";
    by("imagePitchValue").value = pitch.toFixed(1) + " μm";
    by("extMotif").setAttribute("transform", "rotate(" + (-angle) + ")");
    const distance = 100 * wavelength / pitch; // focal length 100 mm, distance in mm
    imageCopies.forEach((group, i) => group.setAttribute("transform",
      "translate(" + (175 + orderNumbers[i]*distance*11) + " 112)"));
    const instruction = playing
      ? (elapsed < 4 ? "找出五幅像中同一个拐角，比较零级与正、负一级的朝向。"
        : elapsed < 9 ? "转动输入图像，观察同一个细节如何在五个级次中同步转动。"
        : "减小光栅周期，跟踪同一级的中心，比较图像间距和图案朝向。")
      : "换个图案或调整滑块，比较各级图像的轮廓与位置。";
    by("imagingCaption").textContent = instruction + "　相邻像中心距约 " + distance.toFixed(2) + " mm。";
  }

  function applyTour() {
    const ramp = (start, length) => Math.max(0, Math.min(1, (elapsed-start)/length));
    if (selected === "orientation") {
      by("grooveAngle").value = Math.round(65*ramp(4, 4));
      by("incidenceAngle").value = (4*ramp(9, 4)).toFixed(1);
      renderOrientation();
    } else {
      by("imageAngle").value = Math.round(65*ramp(4, 4));
      by("imagePitch").value = (12-3*ramp(9, 4)).toFixed(1);
      renderImaging();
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
  by("imageAngle").oninput = by("imagePitch").oninput = renderImaging;
  by("imagePreset").onchange = () => { setMotif(); renderImaging(); };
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
      const pixels = context.getImageData(0, 0, canvas.width, canvas.height);
      for (let i = 0; i < pixels.data.length; i += 4) {
        const light = .2126*pixels.data[i] + .7152*pixels.data[i+1] + .0722*pixels.data[i+2];
        pixels.data[i] = .65*light;
        pixels.data[i+1] = light;
        pixels.data[i+2] = .73*light;
      }
      context.putImageData(pixels, 0, 0);
      if (picker.files[0] !== file) return;
      localImage = canvas.toDataURL();
      by("localImageOption").hidden = false;
      by("imagePreset").value = "local";
      setMotif();
      renderImaging();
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
