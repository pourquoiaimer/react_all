import { useState, useEffect, useRef, useMemo, useCallback } from 'react';
import {
  COLORS,
  COLOR_SCHEMES,
  getFaceMeta,
  MOVE_LABELS,
  createSolvedState,
  cloneState,
  applyMove,
  applySequence,
  validateCube,
  solveLBL,
  solveFast,
  isFastSolverReady,
  getCubieStickerIndices,
  getMoveTransform,
  encodeCubeStateCode,
  decodeCubeStateCode,
} from '../utils/rubiksCubeSolver';
import './RubiksCubeSolver.css';

const FACES_3D = [
  { key: 'U', verts: [[-0.42, 0.48, -0.42], [0.42, 0.48, -0.42], [0.42, 0.48, 0.42], [-0.42, 0.48, 0.42]] },
  { key: 'D', verts: [[-0.42, -0.48, 0.42], [0.42, -0.48, 0.42], [0.42, -0.48, -0.42], [-0.42, -0.48, -0.42]] },
  { key: 'F', verts: [[-0.42, 0.42, 0.48], [0.42, 0.42, 0.48], [0.42, -0.42, 0.48], [-0.42, -0.42, 0.48]] },
  { key: 'B', verts: [[0.42, 0.42, -0.48], [-0.42, 0.42, -0.48], [-0.42, -0.42, -0.48], [0.42, -0.42, -0.48]] },
  { key: 'R', verts: [[0.48, 0.42, 0.42], [0.48, 0.42, -0.42], [0.48, -0.42, -0.42], [0.48, -0.42, 0.42]] },
  { key: 'L', verts: [[-0.48, 0.42, -0.42], [-0.48, 0.42, 0.42], [-0.48, -0.42, 0.42], [-0.48, -0.42, -0.42]] },
];

function rotX(p, a) {
  const c = Math.cos(a);
  const s = Math.sin(a);
  return [p[0], p[1] * c - p[2] * s, p[1] * s + p[2] * c];
}

function rotY(p, a) {
  const c = Math.cos(a);
  const s = Math.sin(a);
  return [p[0] * c + p[2] * s, p[1], -p[0] * s + p[2] * c];
}

function rotZ(p, a) {
  const c = Math.cos(a);
  const s = Math.sin(a);
  return [p[0] * c - p[1] * s, p[0] * s + p[1] * c, p[2]];
}

const DEFAULT_SCRAMBLE = ['R', 'U', "F'", 'L', 'U2', "R'", 'F', "U'"];
const SCHEME_STORAGE_KEY = 'rc_color_scheme';
const STATE_STORAGE_KEY = 'rc_saved_state';
const SOLVER_MODE_KEY = 'rc_solver_mode';

function getInitialSolverMode() {
  try {
    const saved = localStorage.getItem(SOLVER_MODE_KEY);
    if (saved === 'fast' || saved === 'lbl') return saved;
  } catch {
    // ignore storage errors
  }
  return 'fast';
}

function getInitialSchemeId() {
  try {
    const saved = localStorage.getItem(SCHEME_STORAGE_KEY);
    if (saved && COLOR_SCHEMES[saved]) return saved;
  } catch {
    // ignore storage errors
  }
  return 'gr_bo_ol';
}

function loadSavedSession() {
  try {
    const raw = localStorage.getItem(STATE_STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw);
      if (
        parsed &&
        COLOR_SCHEMES[parsed.schemeId] &&
        typeof parsed.cube === 'string' &&
        /^[WYGBOR]{54}$/.test(parsed.cube)
      ) {
        return {
          schemeId: parsed.schemeId,
          cube: parsed.cube.split(''),
          currentStep: Math.max(0, Math.floor(Number(parsed.currentStep) || 0)),
          mode: parsed.mode === 'edit' ? 'edit' : 'demo',
        };
      }
    }
  } catch {
    // ignore storage errors
  }
  const fallbackScheme = getInitialSchemeId();
  return {
    schemeId: fallbackScheme,
    cube: applySequence(createSolvedState(COLOR_SCHEMES[fallbackScheme].centers), DEFAULT_SCRAMBLE),
    currentStep: 0,
    mode: 'demo',
  };
}

export default function RubiksCubeSolver() {
  const initialSession = useMemo(() => loadSavedSession(), []);
  const [schemeId, setSchemeId] = useState(initialSession.schemeId);
  const currentScheme = COLOR_SCHEMES[schemeId] || COLOR_SCHEMES.standard;
  const centers = currentScheme.centers;
  const faceMeta = useMemo(() => getFaceMeta(centers), [centers]);

  const [mode, setMode] = useState(initialSession.mode); // 'demo' | 'edit'
  const [solverMode, setSolverMode] = useState(getInitialSolverMode); // 'fast' | 'lbl'
  const [isSolvingFast, setIsSolvingFast] = useState(false);
  const [initialCube, setInitialCube] = useState(initialSession.cube);
  const [selectedColor, setSelectedColor] = useState('W');
  const [stages, setStages] = useState([]);
  const [currentStep, setCurrentStep] = useState(initialSession.currentStep);
  const [isPlaying, setIsPlaying] = useState(false);
  const [speed, setSpeed] = useState(1);
  const [copied, setCopied] = useState(false);
  const [codeInput, setCodeInput] = useState('');
  const [saveFeedback, setSaveFeedback] = useState(null); // { ok: boolean, msg: string } | null

  const canvasRef = useRef(null);
  const wrapRef = useRef(null);
  const activeTokenRef = useRef(null);
  const isPaintingRef = useRef(false);

  const animRef = useRef({
    progress: 0,
    isPlaying: false,
    playDirection: 1,
    currentStep: 0,
    speed: 1,
    camYaw: -0.58,
    camPitch: 0.48,
    dragging: false,
    lastX: 0,
    lastY: 0,
  });

  const validation = useMemo(() => validateCube(initialCube, centers), [initialCube, centers]);
  const errorSet = useMemo(
    () => new Set(validation.errorIndices || []),
    [validation.errorIndices]
  );

  const { flatMoves, stepStates } = useMemo(() => {
    const moves = [];
    const states = [cloneState(initialCube)];
    let cur = cloneState(initialCube);
    for (const st of stages) {
      for (const m of st.moves) {
        moves.push({ move: m, stageTitle: st.title });
        cur = applyMove(cur, m);
        states.push(cloneState(cur));
      }
    }
    return { flatMoves: moves, stepStates: states };
  }, [initialCube, stages]);

  const runSolver = useCallback((targetCube, targetCenters, targetSolverMode) => {
    if (targetSolverMode === 'fast') {
      return solveFast(targetCube, targetCenters);
    }
    return solveLBL(targetCube);
  }, []);

  // 初次載入自動計算示範或存檔解法
  useEffect(() => {
    const check = validateCube(initialCube, centers);
    if (!check.ok) return;
    if (solverMode === 'fast' && !isFastSolverReady()) {
      setIsSolvingFast(true);
      const timer = setTimeout(() => {
        const initStages = solveFast(initialCube, centers);
        setStages(initStages);
        const total = initStages.reduce((acc, st) => acc + st.moves.length, 0);
        const clamped = Math.min(initialSession.currentStep, total);
        setCurrentStep(clamped);
        animRef.current.currentStep = clamped;
        setIsSolvingFast(false);
      }, 30);
      return () => clearTimeout(timer);
    }
    const initStages = runSolver(initialCube, centers, solverMode);
    setStages(initStages);
    const total = initStages.reduce((acc, st) => acc + st.moves.length, 0);
    const clamped = Math.min(initialSession.currentStep, total);
    setCurrentStep(clamped);
    animRef.current.currentStep = clamped;
    return undefined;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // 自動同步目前狀態與步數至 localStorage
  useEffect(() => {
    try {
      localStorage.setItem(
        STATE_STORAGE_KEY,
        JSON.stringify({
          schemeId,
          cube: initialCube.join(''),
          currentStep,
          mode,
          savedAt: Date.now(),
        })
      );
    } catch {
      // ignore storage errors
    }
  }, [schemeId, initialCube, currentStep, mode]);

  useEffect(() => {
    animRef.current.isPlaying = isPlaying;
  }, [isPlaying]);

  useEffect(() => {
    animRef.current.currentStep = currentStep;
  }, [currentStep]);

  useEffect(() => {
    animRef.current.speed = speed;
  }, [speed]);

  useEffect(() => {
    if (activeTokenRef.current && mode === 'demo') {
      activeTokenRef.current.scrollIntoView({ block: 'nearest', behavior: 'smooth' });
    }
  }, [currentStep, mode]);

  useEffect(() => {
    const stopPaint = () => {
      isPaintingRef.current = false;
    };
    window.addEventListener('mouseup', stopPaint);
    return () => window.removeEventListener('mouseup', stopPaint);
  }, []);

  // 鍵盤快捷鍵（空白鍵播放/暫停、左右鍵上/下一步）
  useEffect(() => {
    const onKeyDown = (e) => {
      if (mode !== 'demo') return;
      if (e.target && (e.target.tagName === 'INPUT' || e.target.tagName === 'TEXTAREA')) return;
      if (e.code === 'Space') {
        e.preventDefault();
        setIsPlaying((prev) => {
          if (!prev && animRef.current.currentStep >= flatMoves.length) {
            setCurrentStep(0);
            animRef.current.currentStep = 0;
            animRef.current.progress = 0;
          }
          return !prev;
        });
      } else if (e.code === 'ArrowRight') {
        e.preventDefault();
        if (animRef.current.currentStep < flatMoves.length) {
          setIsPlaying(false);
          animRef.current.playDirection = 1;
          animRef.current.progress = 0.01;
        }
      } else if (e.code === 'ArrowLeft') {
        e.preventDefault();
        if (animRef.current.currentStep > 0) {
          setIsPlaying(false);
          animRef.current.progress = 0;
          setCurrentStep((s) => Math.max(0, s - 1));
        }
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [mode, flatMoves.length]);

  const computeAndSolve = useCallback(
    (targetCube, switchToDemo = false, targetCenters = centers, targetSolverMode = solverMode) => {
      const check = validateCube(targetCube, targetCenters);
      if (!check.ok) {
        setStages([]);
        setCurrentStep(0);
        animRef.current.currentStep = 0;
        animRef.current.progress = 0;
        setIsPlaying(false);
        return;
      }
      setCurrentStep(0);
      animRef.current.currentStep = 0;
      animRef.current.progress = 0;
      setIsPlaying(false);
      if (targetSolverMode === 'fast' && !isFastSolverReady()) {
        setIsSolvingFast(true);
        setTimeout(() => {
          const nextStages = solveFast(targetCube, targetCenters);
          setStages(nextStages);
          setIsSolvingFast(false);
          if (switchToDemo) setMode('demo');
        }, 30);
        return;
      }
      const nextStages = runSolver(targetCube, targetCenters, targetSolverMode);
      setStages(nextStages);
      if (switchToDemo) setMode('demo');
    },
    [centers, solverMode, runSolver]
  );

  const handleSolverModeChange = (nextMode) => {
    if (nextMode === solverMode) return;
    setSolverMode(nextMode);
    try {
      localStorage.setItem(SOLVER_MODE_KEY, nextMode);
    } catch {
      // ignore storage errors
    }
    computeAndSolve(initialCube, false, centers, nextMode);
  };

  const handleSchemeChange = (nextId) => {
    const nextScheme = COLOR_SCHEMES[nextId];
    if (!nextScheme) return;
    setSchemeId(nextId);
    try {
      localStorage.setItem(SCHEME_STORAGE_KEY, nextId);
    } catch {
      // ignore storage errors
    }
    const nextCube =
      mode === 'edit'
        ? createSolvedState(nextScheme.centers)
        : applySequence(createSolvedState(nextScheme.centers), DEFAULT_SCRAMBLE);
    setInitialCube(nextCube);
    computeAndSolve(nextCube, false, nextScheme.centers);
  };

  // 3D Canvas 渲染與動畫迴圈
  useEffect(() => {
    const canvas = canvasRef.current;
    const wrap = wrapRef.current;
    if (!canvas || !wrap) return;
    const ctx = canvas.getContext('2d');

    const resize = () => {
      const rect = wrap.getBoundingClientRect();
      const dpr = window.devicePixelRatio || 1;
      canvas.width = Math.max(1, Math.floor(rect.width * dpr));
      canvas.height = Math.max(1, Math.floor(rect.height * dpr));
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    };
    resize();

    const ro = new ResizeObserver(resize);
    ro.observe(wrap);

    const project = (p, w, h) => {
      let v = rotY(p, animRef.current.camYaw);
      v = rotX(v, animRef.current.camPitch);
      const fov = Math.min(w, h) * 1.05;
      const z = 6.2 - v[2];
      return { x: w / 2 + (v[0] * fov) / z, y: h / 2 - (v[1] * fov) / z, z };
    };

    let rafId = 0;
    let lastTime = performance.now();

    const renderFrame = (now) => {
      const dt = Math.min(0.05, (now - lastTime) / 1000);
      lastTime = now;
      const anim = animRef.current;

      if (mode === 'demo') {
        if (anim.isPlaying && anim.currentStep < flatMoves.length) {
          anim.progress += dt * 1.4 * anim.speed;
          if (anim.progress >= 1) {
            anim.progress = 0;
            const next = anim.currentStep + 1;
            anim.currentStep = next;
            setCurrentStep(next);
            if (next >= flatMoves.length) {
              anim.isPlaying = false;
              setIsPlaying(false);
            }
          }
        } else if (!anim.isPlaying && anim.progress > 0) {
          anim.progress += dt * 2.4 * anim.speed * anim.playDirection;
          if (anim.progress >= 1) {
            anim.progress = 0;
            const next = anim.currentStep + 1;
            anim.currentStep = next;
            setCurrentStep(next);
          } else if (anim.progress <= 0) {
            anim.progress = 0;
          }
        }
      }

      const rect = wrap.getBoundingClientRect();
      const w = rect.width;
      const h = rect.height;
      ctx.clearRect(0, 0, w, h);

      const state =
        mode === 'edit'
          ? initialCube
          : stepStates[Math.min(anim.currentStep, stepStates.length - 1)] || initialCube;

      const activeItem =
        mode === 'demo' && anim.currentStep < flatMoves.length
          ? flatMoves[anim.currentStep]
          : null;

      const t = anim.progress;
      const ease = t < 0.5 ? 2 * t * t : 1 - Math.pow(-2 * t + 2, 2) / 2;
      const tf = activeItem ? getMoveTransform(activeItem.move, ease) : null;

      const polys = [];
      for (let x = -1; x <= 1; x++) {
        for (let y = -1; y <= 1; y++) {
          for (let z = -1; z <= 1; z++) {
            const stickerIndices = getCubieStickerIndices(x, y, z);
            const isMoving = tf && tf.filter(x, y, z);

            for (const f of FACES_3D) {
              const stateIdx = stickerIndices[f.key];
              const colCode = stateIdx !== undefined ? state[stateIdx] : undefined;
              const fill = colCode ? COLORS[colCode].hex : '#090d16';
              const isError =
                mode === 'edit' && stateIdx !== undefined && errorSet.has(stateIdx);
              const pts = f.verts.map((v) => {
                let p = [x + v[0], y + v[1], z + v[2]];
                if (isMoving) {
                  if (tf.axis === 'x') p = rotX(p, tf.angle);
                  if (tf.axis === 'y') p = rotY(p, tf.angle);
                  if (tf.axis === 'z') p = rotZ(p, tf.angle);
                }
                return project(p, w, h);
              });
              const avgZ = (pts[0].z + pts[1].z + pts[2].z + pts[3].z) / 4;
              polys.push({
                pts,
                avgZ,
                fill,
                highlight: Boolean(colCode && isMoving),
                isError,
              });
            }
          }
        }
      }

      const pulse = 0.5 + 0.5 * Math.sin(now * 0.008);
      polys.sort((a, b) => b.avgZ - a.avgZ);
      for (const poly of polys) {
        ctx.beginPath();
        ctx.moveTo(poly.pts[0].x, poly.pts[0].y);
        ctx.lineTo(poly.pts[1].x, poly.pts[1].y);
        ctx.lineTo(poly.pts[2].x, poly.pts[2].y);
        ctx.lineTo(poly.pts[3].x, poly.pts[3].y);
        ctx.closePath();
        ctx.fillStyle = poly.fill;
        ctx.fill();
        if (poly.isError) {
          ctx.lineWidth = 3.2 + pulse * 1.8;
          ctx.strokeStyle = pulse > 0.5 ? '#fef08a' : '#ef4444';
          ctx.stroke();
          const cx = (poly.pts[0].x + poly.pts[1].x + poly.pts[2].x + poly.pts[3].x) / 4;
          const cy = (poly.pts[0].y + poly.pts[1].y + poly.pts[2].y + poly.pts[3].y) / 4;
          ctx.fillStyle = '#ffffff';
          ctx.font = 'bold 16px sans-serif';
          ctx.textAlign = 'center';
          ctx.textBaseline = 'middle';
          ctx.fillText('!', cx, cy);
        } else {
          ctx.lineWidth = poly.highlight ? 2.2 : 1.2;
          ctx.strokeStyle = poly.highlight ? '#facc15' : '#020617';
          ctx.stroke();
        }
      }

      rafId = requestAnimationFrame(renderFrame);
    };

    rafId = requestAnimationFrame(renderFrame);
    return () => {
      cancelAnimationFrame(rafId);
      ro.disconnect();
    };
  }, [mode, initialCube, flatMoves, stepStates, errorSet]);

  const handlePointerDown = (e) => {
    animRef.current.dragging = true;
    animRef.current.lastX = e.clientX;
    animRef.current.lastY = e.clientY;
    e.currentTarget.setPointerCapture?.(e.pointerId);
  };

  const handlePointerMove = (e) => {
    if (!animRef.current.dragging) return;
    animRef.current.camYaw += (e.clientX - animRef.current.lastX) * 0.008;
    animRef.current.camPitch = Math.max(
      -1.15,
      Math.min(1.15, animRef.current.camPitch + (e.clientY - animRef.current.lastY) * 0.008)
    );
    animRef.current.lastX = e.clientX;
    animRef.current.lastY = e.clientY;
  };

  const handlePointerUp = () => {
    animRef.current.dragging = false;
  };

  const handleScramble = () => {
    const pool = ['R', "R'", 'L', "L'", 'U', "U'", 'D', "D'", 'F', "F'", 'B', "B'"];
    const seq = Array.from({ length: 16 }, () => pool[Math.floor(Math.random() * pool.length)]);
    const scrambled = applySequence(createSolvedState(centers), seq);
    setInitialCube(scrambled);
    computeAndSolve(scrambled, false);
  };

  const handleResetSolved = () => {
    const solved = createSolvedState(centers);
    setInitialCube(solved);
    computeAndSolve(solved, false);
  };

  const handlePaintSticker = (idx) => {
    setInitialCube((prev) => {
      if (prev[idx] === selectedColor) return prev;
      const next = cloneState(prev);
      next[idx] = selectedColor;
      return next;
    });
  };

  const handleCopyAll = () => {
    const text = stages
      .map((st) => `${st.title}：\n${st.moves.map((m) => MOVE_LABELS[m] || m).join(', ')}`)
      .join('\n\n');
    navigator.clipboard.writeText(text).then(() => {
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    });
  };

  const togglePlay = () => {
    if (currentStep >= flatMoves.length) {
      setCurrentStep(0);
      animRef.current.currentStep = 0;
      animRef.current.progress = 0;
    }
    setIsPlaying((p) => !p);
  };

  const handleNext = () => {
    if (currentStep >= flatMoves.length) return;
    setIsPlaying(false);
    animRef.current.playDirection = 1;
    animRef.current.progress = 0.01;
  };

  const handlePrev = () => {
    if (currentStep <= 0) return;
    setIsPlaying(false);
    animRef.current.progress = 0;
    setCurrentStep((s) => Math.max(0, s - 1));
  };

  const handleRestart = () => {
    setIsPlaying(false);
    animRef.current.progress = 0;
    setCurrentStep(0);
  };

  const resetCam = () => {
    animRef.current.camYaw = -0.58;
    animRef.current.camPitch = 0.48;
  };

  const currentStateCode = useMemo(
    () => encodeCubeStateCode({ schemeId, cube: initialCube, currentStep }),
    [schemeId, initialCube, currentStep]
  );

  const showSaveFeedback = (ok, msg) => {
    setSaveFeedback({ ok, msg });
    setTimeout(() => {
      setSaveFeedback((prev) => (prev && prev.msg === msg ? null : prev));
    }, 3000);
  };

  const handleSaveAndCopyCode = () => {
    try {
      localStorage.setItem(
        STATE_STORAGE_KEY,
        JSON.stringify({
          schemeId,
          cube: initialCube.join(''),
          currentStep,
          mode,
          savedAt: Date.now(),
        })
      );
    } catch {
      // ignore storage errors
    }
    setCodeInput(currentStateCode);
    if (navigator.clipboard?.writeText) {
      navigator.clipboard
        .writeText(currentStateCode)
        .then(() => showSaveFeedback(true, `✅ 已儲存並複製狀態代碼（步驟 ${currentStep}）`))
        .catch(() => showSaveFeedback(true, `✅ 已儲存至本機，請手動複製左側代碼`));
    } else {
      showSaveFeedback(true, `✅ 已儲存至本機（步驟 ${currentStep}）`);
    }
  };

  const handleImportCode = () => {
    const decoded = decodeCubeStateCode(codeInput);
    if (!decoded.ok) {
      showSaveFeedback(false, `❌ ${decoded.msg}`);
      return;
    }
    const targetScheme = COLOR_SCHEMES[decoded.schemeId];
    setSchemeId(decoded.schemeId);
    try {
      localStorage.setItem(SCHEME_STORAGE_KEY, decoded.schemeId);
    } catch {
      // ignore storage errors
    }
    setInitialCube(decoded.cube);
    setIsPlaying(false);
    animRef.current.progress = 0;

    const check = validateCube(decoded.cube, targetScheme.centers);
    if (check.ok) {
      const applyImported = (nextStages) => {
        const total = nextStages.reduce((acc, st) => acc + st.moves.length, 0);
        const clampedStep = Math.min(decoded.currentStep, total);
        setStages(nextStages);
        setCurrentStep(clampedStep);
        animRef.current.currentStep = clampedStep;
        setMode('demo');
        showSaveFeedback(true, `✅ 已載入狀態並跳至第 ${clampedStep} / ${total} 步！`);
      };
      if (solverMode === 'fast' && !isFastSolverReady()) {
        setIsSolvingFast(true);
        setTimeout(() => {
          applyImported(solveFast(decoded.cube, targetScheme.centers));
          setIsSolvingFast(false);
        }, 30);
      } else {
        applyImported(runSolver(decoded.cube, targetScheme.centers, solverMode));
      }
    } else {
      setStages([]);
      setCurrentStep(0);
      animRef.current.currentStep = 0;
      setMode('edit');
      showSaveFeedback(true, '✅ 已載入填色進度（尚未完成填色，已切換至填色模式）');
    }
  };

  const progressPct =
    flatMoves.length === 0 ? 100 : Math.round((currentStep / flatMoves.length) * 100);

  let badgeText = '準備就緒';
  let bannerText = '點擊「自動播放」或「下一步」';
  if (mode === 'edit') {
    badgeText = '3D 即時預覽';
    bannerText = '填色中：可拖曳旋轉檢查 6 面顏色';
  } else if (flatMoves.length === 0) {
    badgeText = '已完成';
    bannerText = '🎉 六面完全復原！';
  } else if (currentStep >= flatMoves.length) {
    badgeText = '全部通關';
    bannerText = '🎉 恭喜完成全部復原！';
  } else {
    const item = flatMoves[currentStep];
    badgeText = item.stageTitle;
    bannerText = `第 ${currentStep + 1} 步：${MOVE_LABELS[item.move] || item.move}`;
  }

  let globalTokenIndex = 0;

  const renderFaceSlot = (face) => {
    const meta = faceMeta[face];
    return (
      <div key={face} className="rc-face-slot">
        <div className="rc-face-label">{meta.title}</div>
        <div className="rc-face-grid">
          {Array.from({ length: 9 }, (_, i) => {
            const idx = meta.offset + i;
            const isCenter = i === 4;
            const isError = !isCenter && errorSet.has(idx);
            const colorCode = initialCube[idx];
            return (
              <div
                key={idx}
                className={`rc-sticker ${isCenter ? 'center' : ''} ${isError ? 'error' : ''}`}
                style={{ background: COLORS[colorCode].hex }}
                onMouseDown={() => {
                  if (isCenter) return;
                  isPaintingRef.current = true;
                  handlePaintSticker(idx);
                }}
                onMouseEnter={() => {
                  if (isCenter || !isPaintingRef.current) return;
                  handlePaintSticker(idx);
                }}
              />
            );
          })}
        </div>
      </div>
    );
  };

  return (
    <div className="rc-app">
      <header className="rc-header">
        <div className="rc-header-info">
          <h2>🧩 兒童版 3x3 魔術方塊六面填色與自動求解 3D 動畫器</h2>
          <p>
            拿法基準：<strong>{currentScheme.desc}</strong>
          </p>
          <div className="rc-scheme-bar">
            <label htmlFor="rcSchemeSelect">配色方案：</label>
            <select
              id="rcSchemeSelect"
              className="rc-scheme-select"
              value={schemeId}
              onChange={(e) => handleSchemeChange(e.target.value)}
            >
              {Object.values(COLOR_SCHEMES).map((s) => (
                <option key={s.id} value={s.id}>
                  {s.label}
                </option>
              ))}
            </select>
            <div className="rc-solver-toggle" role="group" aria-label="求解演算法模式">
              <button
                type="button"
                className={`rc-solver-btn ${solverMode === 'fast' ? 'active' : ''}`}
                disabled={isSolvingFast}
                onClick={() => handleSolverModeChange('fast')}
              >
                {isSolvingFast && solverMode === 'fast' ? '⏳ 計算中...' : '⚡ 快速最短 (~20步)'}
              </button>
              <button
                type="button"
                className={`rc-solver-btn ${solverMode === 'lbl' ? 'active' : ''}`}
                disabled={isSolvingFast}
                onClick={() => handleSolverModeChange('lbl')}
              >
                🧩 兒童教學 (7關)
              </button>
            </div>
          </div>
        </div>
        <div className="rc-header-actions">
          <div className="rc-tabs" role="tablist">
            <button
              type="button"
              className={`rc-tab ${mode === 'demo' ? 'active' : ''}`}
              onClick={() => {
                setIsPlaying(false);
                setMode('demo');
              }}
            >
              🎬 3D 動畫演示
            </button>
            <button
              type="button"
              className={`rc-tab ${mode === 'edit' ? 'active' : ''}`}
              onClick={() => {
                setIsPlaying(false);
                setMode('edit');
              }}
            >
              🎨 六面填色輸入
            </button>
          </div>
          <button type="button" className="rc-btn rc-btn-sm" onClick={handleScramble}>
            🎲 隨機打亂
          </button>
          <button type="button" className="rc-btn rc-btn-sm" onClick={handleResetSolved}>
            ✨ 重置已復原
          </button>
        </div>
      </header>

      <div className="rc-save-bar">
        <div className="rc-save-group">
          <button type="button" className="rc-btn rc-btn-sm rc-btn-primary" onClick={handleSaveAndCopyCode}>
            💾 儲存並複製狀態代碼
          </button>
          <input
            type="text"
            className="rc-code-input"
            value={codeInput}
            onChange={(e) => setCodeInput(e.target.value)}
            placeholder="貼上 RC1:... 狀態代碼還原進度"
            aria-label="狀態代碼輸入框"
          />
          <button
            type="button"
            className="rc-btn rc-btn-sm"
            onClick={handleImportCode}
            disabled={!codeInput.trim()}
          >
            📥 載入代碼
          </button>
        </div>
        {saveFeedback ? (
          <span className={`rc-save-msg ${saveFeedback.ok ? 'ok' : 'err'}`}>
            {saveFeedback.msg}
          </span>
        ) : (
          <span className="rc-save-auto">
            已自動同步至瀏覽器 localStorage（目前第 {currentStep} 步）
          </span>
        )}
      </div>

      <div className="rc-split-grid">
        {/* 左側永遠是 3D 魔方畫布與控制列，確保動畫與右側步驟／填色在同一個視窗內 */}
        <section className="rc-panel">
          <div className="rc-panel-title">
            <span>
              {mode === 'demo'
                ? '1. 3D 動畫演示（拖曳可旋轉視角）'
                : '1. 3D 即時預覽（拖曳檢查各面）'}
            </span>
            {mode === 'demo' && (
              <span style={{ fontSize: '0.9rem', color: 'var(--rc-gold)' }}>
                步驟 {currentStep} / {flatMoves.length}
              </span>
            )}
          </div>

          <div className="rc-canvas-wrap" ref={wrapRef}>
            <canvas
              ref={canvasRef}
              className="rc-canvas"
              onPointerDown={handlePointerDown}
              onPointerMove={handlePointerMove}
              onPointerUp={handlePointerUp}
              onPointerCancel={handlePointerUp}
            />
            <div className="rc-hud-top">
              <div className="rc-stage-badge">{badgeText}</div>
              <button
                type="button"
                className="rc-btn rc-btn-sm"
                style={{ pointerEvents: 'auto' }}
                onClick={resetCam}
              >
                重置視角
              </button>
            </div>
            <div className="rc-move-banner">{bannerText}</div>
          </div>

          {mode === 'demo' ? (
            <>
              <div className="rc-progress-track" title={`進度 ${progressPct}%`}>
                <div className="rc-progress-fill" style={{ width: `${progressPct}%` }} />
              </div>
              <div className="rc-controls">
                <button
                  type="button"
                  className="rc-btn rc-btn-gold"
                  onClick={togglePlay}
                  disabled={flatMoves.length === 0}
                >
                  {isPlaying ? '⏸ 暫停' : '▶ 自動播放'}
                </button>
                <button
                  type="button"
                  className="rc-btn"
                  onClick={handlePrev}
                  disabled={currentStep <= 0}
                >
                  ⏮ 上一步
                </button>
                <button
                  type="button"
                  className="rc-btn rc-btn-primary"
                  onClick={handleNext}
                  disabled={currentStep >= flatMoves.length}
                >
                  下一步 ⏭
                </button>
                <button
                  type="button"
                  className="rc-btn"
                  onClick={handleRestart}
                  disabled={flatMoves.length === 0}
                >
                  ↺ 回到起點
                </button>
                <div className="rc-speed-box">
                  <label htmlFor="rcSpeedRange">速度 {speed}x</label>
                  <input
                    id="rcSpeedRange"
                    type="range"
                    min="0.5"
                    max="2.5"
                    step="0.25"
                    value={speed}
                    onChange={(e) => setSpeed(Number(e.target.value))}
                  />
                </div>
              </div>
              <div className="rc-hint-bar">
                <span>💡 快捷鍵：空白鍵 播放/暫停、← / → 切換步驟</span>
                <span>點擊右側任一口訣可直接跳到該步</span>
              </div>
            </>
          ) : (
            <>
              <div className={`rc-status ${validation.ok ? 'ok' : 'err'}`}>
                {validation.msg}
              </div>
              <div className="rc-controls">
                <button
                  type="button"
                  className="rc-btn rc-btn-gold"
                  disabled={!validation.ok}
                  onClick={() => computeAndSolve(initialCube, true)}
                  style={{ width: '100%', padding: '11px 16px', fontSize: '1rem' }}
                >
                  🚀 計算專屬解法並開始 3D 演示
                </button>
              </div>
            </>
          )}
        </section>

        {/* 右側：演示模式顯示白話口訣清單；填色模式顯示調色盤與六面展開圖 */}
        {mode === 'demo' ? (
          <section className="rc-panel">
            <div className="rc-panel-title">
              <span>2. 兒童白話口訣清單（對照左側 3D 同步觀看）</span>
              <button
                type="button"
                className="rc-btn rc-btn-sm"
                onClick={handleCopyAll}
                disabled={stages.length === 0}
              >
                {copied ? '✅ 已複製！' : '📋 複製口訣'}
              </button>
            </div>

            <div className="rc-formula-box">
              {flatMoves.length === 0 ? (
                <div style={{ color: 'var(--rc-success)', fontWeight: 700 }}>
                  🎉 魔術方塊已經是完全復原狀態囉！可以按上方「🎲 隨機打亂」或切換到「🎨 六面填色輸入」。
                </div>
              ) : (
                stages.map((st, stIdx) => {
                  const stageStartIdx = globalTokenIndex;
                  const stageEndIdx = stageStartIdx + st.moves.length - 1;
                  const isStageActive =
                    currentStep >= stageStartIdx && currentStep <= stageEndIdx;

                  return (
                    <div
                      key={`${st.title}-${stIdx}`}
                      className={`rc-stage-block ${isStageActive ? 'active' : ''}`}
                    >
                      <div className="rc-stage-header">
                        {st.title}（共 {st.moves.length} 步）
                      </div>
                      <div className="rc-tokens">
                        {st.moves.map((m, localIdx) => {
                          const idx = globalTokenIndex++;
                          const isCurrent = idx === currentStep;
                          const isDone = idx < currentStep;
                          return (
                            <span key={idx}>
                              <span
                                ref={isCurrent ? activeTokenRef : null}
                                className={`rc-token ${isDone ? 'done' : ''} ${
                                  isCurrent ? 'current' : ''
                                }`}
                                onClick={() => {
                                  setIsPlaying(false);
                                  animRef.current.progress = 0;
                                  setCurrentStep(idx);
                                }}
                              >
                                {MOVE_LABELS[m] || m}
                              </span>
                              {localIdx < st.moves.length - 1 && (
                                <span className="rc-comma">, </span>
                              )}
                            </span>
                          );
                        })}
                      </div>
                    </div>
                  );
                })
              )}
            </div>
          </section>
        ) : (
          <section className="rc-panel">
            <div className="rc-panel-title">
              <span>2. 輸入手上魔術方塊的 6 面顏色</span>
            </div>

            <div style={{ fontSize: '0.86rem', color: 'var(--rc-muted)' }}>
              先點選下方色塊，再點擊或按住滑鼠拖曳塗色（中心點固定不可更改）：
            </div>

            <div className="rc-palette">
              {Object.entries(COLORS).map(([code, info]) => (
                <button
                  key={code}
                  type="button"
                  className={`rc-swatch ${selectedColor === code ? 'selected' : ''}`}
                  onClick={() => setSelectedColor(code)}
                >
                  <span className="rc-dot" style={{ background: info.hex }} />
                  {info.name}色
                </button>
              ))}
            </div>

            <div className="rc-net">
              <div />
              {renderFaceSlot('U')}
              <div />
              <div />

              {['L', 'F', 'R', 'B'].map((f) => renderFaceSlot(f))}

              <div />
              {renderFaceSlot('D')}
              <div />
              <div />
            </div>

            <div style={{ fontSize: '0.82rem', color: 'var(--rc-muted)' }}>
              💡 提示：左側 3D 預覽會即時同步顯示您塗上的顏色，填完後點擊左下角「計算專屬解法並開始 3D 演示」即可。
            </div>
          </section>
        )}
      </div>
    </div>
  );
}
