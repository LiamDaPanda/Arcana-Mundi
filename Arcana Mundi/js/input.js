// ============================================================
// input.js -- keyboard + mouse, pointer lock
// ============================================================

const Input = (() => {
  const keys = {};
  let _justPressed  = {};
  let _justReleased = {};

  const mouse = {
    dx: 0, dy: 0,           // accumulated mouse delta (pointer-locked)
    x: 0, y: 0,             // screen position (cursor mode)
    left: false, right: false,
    leftJustDown: false, leftJustUp: false,
    sensitivity: 0.0018,
  };

  let _pointerLocked = false;
  let _canvas = null;

  // ---- Keyboard ----
  window.addEventListener("keydown", e => {
    if (!keys[e.code]) _justPressed[e.code] = true;
    keys[e.code] = true;
    if (["Tab","Space","KeyE","KeyF","KeyC","KeyQ","KeyK","KeyP","Digit1","Digit2","Digit3","Digit4","F5","F9","ShiftLeft","ShiftRight"].includes(e.code)) {
      e.preventDefault();
    }
  });
  window.addEventListener("keyup", e => {
    _justReleased[e.code] = true;
    keys[e.code] = false;
  });

  // ---- Mouse ----
  window.addEventListener("mousemove", e => {
    if (_pointerLocked) {
      mouse.dx += e.movementX;
      mouse.dy += e.movementY;
    }
    mouse.x = e.clientX;
    mouse.y = e.clientY;
  });
  window.addEventListener("mousedown", e => {
    if (e.button === 0) { mouse.left = true;  mouse.leftJustDown = true; }
    if (e.button === 2)   mouse.right = true;
  });
  window.addEventListener("mouseup", e => {
    if (e.button === 0) { mouse.left = false; mouse.leftJustUp = true; }
    if (e.button === 2)   mouse.right = false;
  });
  window.addEventListener("contextmenu", e => e.preventDefault());

  // ---- Pointer Lock ----
  document.addEventListener("pointerlockchange", () => {
    _pointerLocked = document.pointerLockElement === _canvas;
    if (_pointerLocked) {
      document.getElementById("pointer-lock-notice").classList.add("hidden");
      document.getElementById("crosshair").style.display = "";
    } else {
      document.getElementById("crosshair").style.display = "none";
    }
  });
  document.addEventListener("pointerlockerror", () => {
    console.warn("Pointer lock failed");
  });

  function initPointerLock(canvas) {
    _canvas = canvas;
    // Hide crosshair until pointer is locked
    document.getElementById("crosshair").style.display = "none";
    // Listen on document so clicks on the overlay notice also trigger lock
    document.addEventListener("click", () => {
      if (!_pointerLocked && !_anyPanelOpen()) {
        canvas.requestPointerLock();
      }
    });
  }

  function _anyPanelOpen() {
    // Block pointer lock while class select or any panel is open
    const classSelect = document.getElementById("class-select-overlay");
    if (classSelect && classSelect.style.display !== "none") return true;
    return Array.from(document.querySelectorAll(".panel")).some(p => !p.classList.contains("hidden"));
  }

  function requestLock() {
    if (_canvas && !_pointerLocked) _canvas.requestPointerLock();
  }
  function releaseLock() {
    if (_pointerLocked) document.exitPointerLock();
  }
  function isLocked() { return _pointerLocked; }

  // ---- API ----
  function isDown(code)      { return !!keys[code]; }
  function justPressed(code) { return !!_justPressed[code]; }
  function justReleased(code){ return !!_justReleased[code]; }

  function moveDir() {
    let x = 0, z = 0;
    if (keys["KeyW"] || keys["ArrowUp"])    z -= 1;
    if (keys["KeyS"] || keys["ArrowDown"])  z += 1;
    if (keys["KeyA"] || keys["ArrowLeft"])  x -= 1;
    if (keys["KeyD"] || keys["ArrowRight"]) x += 1;
    const len = Math.sqrt(x * x + z * z);
    if (len > 0) { x /= len; z /= len; }
    return { x, z };
  }

  function flush() {
    _justPressed  = {};
    _justReleased = {};
    mouse.dx = 0; mouse.dy = 0;
    mouse.leftJustDown = false;
    mouse.leftJustUp   = false;
  }

  return {
    keys, mouse,
    initPointerLock, requestLock, releaseLock, isLocked,
    isDown, justPressed, justReleased, moveDir, flush,
  };
})();
