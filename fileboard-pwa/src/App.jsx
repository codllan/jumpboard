import { useState, useRef, useEffect, useCallback } from "react";

const STORAGE_KEY = "fileboard-data";

const STEPS = {
  UPLOAD: "upload",
  CAL_PT1: "cal_pt1",
  CAL_PT2: "cal_pt2",
  CAL_DIST: "cal_dist",
  MARK_FOUL: "mark_foul",
  MARK_TOE: "mark_toe",
  REVIEW: "review",
};

const STEP_LABELS = {
  [STEPS.UPLOAD]: "Upload Photo",
  [STEPS.CAL_PT1]: "Tap 1st calibration point on tape",
  [STEPS.CAL_PT2]: "Tap 2nd calibration point on tape",
  [STEPS.CAL_DIST]: "Enter known distance between points",
  [STEPS.MARK_FOUL]: "Tap the foul line edge",
  [STEPS.MARK_TOE]: "Tap the toe contact point",
  [STEPS.REVIEW]: "Review & Save",
};

const COLORS = {
  bg: "#0f1114",
  surface: "#181b20",
  surfaceHover: "#22262d",
  border: "#2a2e35",
  text: "#e8e9eb",
  textMuted: "#8b919a",
  accent: "#ff5722",
  accentDim: "rgba(255,87,34,0.15)",
  cal: "#00bcd4",
  calDim: "rgba(0,188,212,0.15)",
  foul: "#ff1744",
  foulDim: "rgba(255,23,68,0.15)",
  toe: "#76ff03",
  toeDim: "rgba(118,255,3,0.15)",
  fair: "#00e676",
  fairDim: "rgba(0,230,118,0.12)",
  warning: "#ffc107",
};

function loadData() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    return raw ? JSON.parse(raw) : { athletes: [], jumps: [] };
  } catch {
    return { athletes: [], jumps: [] };
  }
}

function saveData(data) {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(data));
  } catch (e) {
    console.error("Save failed", e);
  }
}

function dist(a, b) {
  return Math.sqrt((a.x - b.x) ** 2 + (a.y - b.y) ** 2);
}

function Dot({ x, y, color, label, size = 12 }) {
  return (
    <g>
      <circle cx={x} cy={y} r={size / 2 + 4} fill={color} opacity={0.25} />
      <circle
        cx={x}
        cy={y}
        r={size / 2}
        fill={color}
        stroke="#000"
        strokeWidth={1.5}
      />
      {label && (
        <text
          x={x}
          y={y - size}
          textAnchor="middle"
          fill={color}
          fontSize={11}
          fontWeight={700}
          fontFamily="'JetBrains Mono', monospace"
        >
          {label}
        </text>
      )}
    </g>
  );
}

function MiniChart({ data, width = 220, height = 80 }) {
  if (!data || data.length < 2) return null;
  const vals = data.map((d) => d.value);
  const min = Math.min(...vals);
  const max = Math.max(...vals);
  const range = max - min || 1;
  const padY = 8;
  const padX = 4;
  const usableW = width - padX * 2;
  const usableH = height - padY * 2;

  const points = vals.map((v, i) => {
    const x = padX + (i / (vals.length - 1)) * usableW;
    const y = padY + usableH - ((v - min) / range) * usableH;
    return { x, y, v, foul: data[i].foul };
  });

  const line = points
    .map((p, i) => `${i === 0 ? "M" : "L"}${p.x},${p.y}`)
    .join(" ");
  const zeroY =
    min <= 0 && max >= 0
      ? padY + usableH - ((0 - min) / range) * usableH
      : null;

  return (
    <svg width={width} height={height} style={{ display: "block" }}>
      {zeroY !== null && (
        <line
          x1={padX}
          y1={zeroY}
          x2={width - padX}
          y2={zeroY}
          stroke={COLORS.foul}
          strokeWidth={1}
          strokeDasharray="4 3"
          opacity={0.5}
        />
      )}
      <path d={line} fill="none" stroke={COLORS.accent} strokeWidth={2} />
      {points.map((p, i) => (
        <circle
          key={i}
          cx={p.x}
          cy={p.y}
          r={3.5}
          fill={p.foul ? COLORS.foul : COLORS.fair}
          stroke={COLORS.bg}
          strokeWidth={1}
        />
      ))}
    </svg>
  );
}

export default function FileBoard() {
  const [view, setView] = useState("measure");
  const [step, setStep] = useState(STEPS.UPLOAD);
  const [imgSrc, setImgSrc] = useState(null);
  const [calPt1, setCalPt1] = useState(null);
  const [calPt2, setCalPt2] = useState(null);
  const [calDist, setCalDist] = useState("");
  const [foulPt, setFoulPt] = useState(null);
  const [toePt, setToePt] = useState(null);
  const [pxPerCm, setPxPerCm] = useState(null);
  const [resultCm, setResultCm] = useState(null);
  const [isFoul, setIsFoul] = useState(false);
  const [eventType, setEventType] = useState("long");
  const [selectedAthlete, setSelectedAthlete] = useState("");
  const [newAthlete, setNewAthlete] = useState("");
  const [data, setData] = useState({ athletes: [], jumps: [] });
  const [imgSize, setImgSize] = useState({ w: 0, h: 0 });
  const [jumpDist, setJumpDist] = useState("");
  const [filterAthlete, setFilterAthlete] = useState("");
  const imgRef = useRef(null);

  useEffect(() => {
    setData(loadData());
  }, []);

  const persist = useCallback((newData) => {
    setData(newData);
    saveData(newData);
  }, []);

  const handleImgLoad = () => {
    if (imgRef.current) {
      setImgSize({
        w: imgRef.current.naturalWidth,
        h: imgRef.current.naturalHeight,
      });
    }
  };

  const getRelativeCoords = (clientX, clientY) => {
    const rect = imgRef.current.getBoundingClientRect();
    const scaleX = imgRef.current.naturalWidth / rect.width;
    const scaleY = imgRef.current.naturalHeight / rect.height;
    return {
      x: (clientX - rect.left) * scaleX,
      y: (clientY - rect.top) * scaleY,
    };
  };

  const handleImageTap = (clientX, clientY) => {
    const pt = getRelativeCoords(clientX, clientY);
    if (step === STEPS.CAL_PT1) {
      setCalPt1(pt);
      setStep(STEPS.CAL_PT2);
    } else if (step === STEPS.CAL_PT2) {
      setCalPt2(pt);
      setStep(STEPS.CAL_DIST);
    } else if (step === STEPS.MARK_FOUL) {
      setFoulPt(pt);
      setStep(STEPS.MARK_TOE);
    } else if (step === STEPS.MARK_TOE) {
      setToePt(pt);
      const ppc = dist(calPt1, calPt2) / parseFloat(calDist);
      const measured = dist(pt, foulPt) / ppc;
      // Simple heuristic: if toe is "behind" foul line it's fair
      // This depends on camera orientation — user can toggle manually
      setResultCm(measured);
      setIsFoul(false);
      setPxPerCm(ppc);
      setStep(STEPS.REVIEW);
    }
  };

  const handleClick = (e) => {
    if (
      ![STEPS.CAL_PT1, STEPS.CAL_PT2, STEPS.MARK_FOUL, STEPS.MARK_TOE].includes(step)
    )
      return;
    e.preventDefault();
    handleImageTap(e.clientX, e.clientY);
  };

  const handleTouchEnd = (e) => {
    if (
      ![STEPS.CAL_PT1, STEPS.CAL_PT2, STEPS.MARK_FOUL, STEPS.MARK_TOE].includes(step)
    )
      return;
    e.preventDefault();
    const touch = e.changedTouches[0];
    handleImageTap(touch.clientX, touch.clientY);
  };

  const handleCalSubmit = () => {
    const v = parseFloat(calDist);
    if (v > 0) {
      setStep(STEPS.MARK_FOUL);
    }
  };

  const saveJump = () => {
    const jump = {
      id: Date.now().toString(36),
      athlete: selectedAthlete,
      event: eventType,
      placementCm: Math.round(resultCm * 10) / 10,
      isFoul,
      jumpDistM: jumpDist ? parseFloat(jumpDist) : null,
      timestamp: new Date().toISOString(),
    };
    const newData = { ...data, jumps: [...data.jumps, jump] };
    persist(newData);
    resetMeasure();
  };

  const addAthlete = () => {
    const name = newAthlete.trim();
    if (!name || data.athletes.includes(name)) return;
    const newData = { ...data, athletes: [...data.athletes, name] };
    persist(newData);
    setSelectedAthlete(name);
    setNewAthlete("");
  };

  const deleteJump = (id) => {
    const newData = { ...data, jumps: data.jumps.filter((j) => j.id !== id) };
    persist(newData);
  };

  const deleteAthlete = (name) => {
    const newData = {
      athletes: data.athletes.filter((a) => a !== name),
      jumps: data.jumps.filter((j) => j.athlete !== name),
    };
    persist(newData);
    if (selectedAthlete === name) setSelectedAthlete("");
  };

  const resetMeasure = () => {
    setStep(STEPS.UPLOAD);
    setImgSrc(null);
    setCalPt1(null);
    setCalPt2(null);
    setCalDist("");
    setFoulPt(null);
    setToePt(null);
    setPxPerCm(null);
    setResultCm(null);
    setIsFoul(false);
    setJumpDist("");
  };

  const handleFile = (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = (ev) => {
      setImgSrc(ev.target.result);
      setStep(STEPS.CAL_PT1);
    };
    reader.readAsDataURL(file);
  };

  const exportCSV = () => {
    const header = "Athlete,Event,Placement (cm),Foul,Jump Distance (m),Date,Time\n";
    const rows = data.jumps
      .map((j) => {
        const d = new Date(j.timestamp);
        return `"${j.athlete}",${j.event},${j.placementCm},${j.isFoul ? "FOUL" : "FAIR"},${j.jumpDistM || ""},${d.toLocaleDateString()},${d.toLocaleTimeString()}`;
      })
      .join("\n");
    const blob = new Blob([header + rows], { type: "text/csv" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `fileboard-export-${new Date().toISOString().slice(0, 10)}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const getAthleteStats = (name) => {
    const jumps = data.jumps.filter((j) => j.athlete === name);
    if (!jumps.length) return null;
    const fair = jumps.filter((j) => !j.isFoul);
    const avgPlacement = fair.length
      ? (fair.reduce((s, j) => s + j.placementCm, 0) / fair.length).toFixed(1)
      : "—";
    const foulRate = (
      (jumps.filter((j) => j.isFoul).length / jumps.length) *
      100
    ).toFixed(0);
    const stdDev =
      fair.length > 1
        ? Math.sqrt(
            fair.reduce(
              (s, j) => s + (j.placementCm - parseFloat(avgPlacement)) ** 2,
              0
            ) /
              (fair.length - 1)
          ).toFixed(1)
        : null;
    const chartData = jumps.map((j) => ({
      value: j.isFoul ? -j.placementCm : j.placementCm,
      foul: j.isFoul,
    }));
    return { total: jumps.length, avgPlacement, foulRate, stdDev, chartData, jumps };
  };

  const renderOverlay = () => {
    if (!imgSrc || !imgSize.w) return null;
    return (
      <svg
        style={{
          position: "absolute",
          top: 0,
          left: 0,
          width: "100%",
          height: "100%",
          pointerEvents: "none",
        }}
        viewBox={`0 0 ${imgSize.w} ${imgSize.h}`}
        preserveAspectRatio="xMidYMid meet"
      >
        {calPt1 && (
          <Dot x={calPt1.x} y={calPt1.y} color={COLORS.cal} label="CAL 1" />
        )}
        {calPt2 && (
          <>
            <Dot
              x={calPt2.x}
              y={calPt2.y}
              color={COLORS.cal}
              label="CAL 2"
            />
            <line
              x1={calPt1.x}
              y1={calPt1.y}
              x2={calPt2.x}
              y2={calPt2.y}
              stroke={COLORS.cal}
              strokeWidth={2}
              strokeDasharray="6 4"
            />
          </>
        )}
        {foulPt && (
          <Dot
            x={foulPt.x}
            y={foulPt.y}
            color={COLORS.foul}
            label="FOUL LINE"
            size={14}
          />
        )}
        {toePt && (
          <>
            <Dot
              x={toePt.x}
              y={toePt.y}
              color={COLORS.toe}
              label="TOE"
              size={14}
            />
            <line
              x1={foulPt.x}
              y1={foulPt.y}
              x2={toePt.x}
              y2={toePt.y}
              stroke={isFoul ? COLORS.foul : COLORS.fair}
              strokeWidth={2.5}
              strokeDasharray="6 4"
            />
          </>
        )}
      </svg>
    );
  };

  const inputStyle = {
    background: COLORS.surface,
    border: `1px solid ${COLORS.border}`,
    color: COLORS.text,
    padding: "10px 14px",
    borderRadius: 8,
    fontSize: 15,
    outline: "none",
    fontFamily: "'JetBrains Mono', monospace",
    width: "100%",
    boxSizing: "border-box",
  };

  const btnStyle = (color = COLORS.accent) => ({
    background: color,
    color: "#000",
    border: "none",
    borderRadius: 8,
    padding: "12px 20px",
    fontSize: 14,
    fontWeight: 700,
    cursor: "pointer",
    fontFamily: "'JetBrains Mono', monospace",
    letterSpacing: "0.03em",
    textTransform: "uppercase",
  });

  const tabStyle = (active) => ({
    padding: "10px 18px",
    border: "none",
    borderBottom: active
      ? `2px solid ${COLORS.accent}`
      : "2px solid transparent",
    background: "transparent",
    color: active ? COLORS.text : COLORS.textMuted,
    cursor: "pointer",
    fontSize: 13,
    fontWeight: 700,
    fontFamily: "'JetBrains Mono', monospace",
    letterSpacing: "0.06em",
    textTransform: "uppercase",
    transition: "all 0.2s",
  });

  return (
    <div
      style={{
        background: COLORS.bg,
        minHeight: "100vh",
        minHeight: "100dvh",
        color: COLORS.text,
        fontFamily: "'Outfit', sans-serif",
        WebkitTapHighlightColor: "transparent",
      }}
    >
      <link
        href="https://fonts.googleapis.com/css2?family=JetBrains+Mono:wght@400;600;700&family=Outfit:wght@300;400;500;600;700&display=swap"
        rel="stylesheet"
      />

      {/* Header */}
      <div
        style={{
          borderBottom: `1px solid ${COLORS.border}`,
          padding: "16px 20px",
          paddingTop: "max(16px, env(safe-area-inset-top))",
          position: "sticky",
          top: 0,
          background: COLORS.bg,
          zIndex: 100,
        }}
      >
        <div
          style={{
            display: "flex",
            alignItems: "center",
            gap: 10,
            marginBottom: 12,
          }}
        >
          <div
            style={{
              width: 8,
              height: 8,
              background: COLORS.accent,
              borderRadius: "50%",
            }}
          />
          <span
            style={{
              fontFamily: "'JetBrains Mono', monospace",
              fontWeight: 700,
              fontSize: 18,
              letterSpacing: "0.08em",
              textTransform: "uppercase",
            }}
          >
            File Board
          </span>
          <span
            style={{
              fontFamily: "'JetBrains Mono', monospace",
              fontSize: 11,
              color: COLORS.textMuted,
              marginLeft: 4,
            }}
          >
            Takeoff Tracker
          </span>
        </div>
        <div style={{ display: "flex", gap: 4 }}>
          {[
            ["measure", "Measure"],
            ["log", "Log"],
            ["athletes", "Athletes"],
          ].map(([v, label]) => (
            <button
              key={v}
              onClick={() => setView(v)}
              style={tabStyle(view === v)}
            >
              {label}
            </button>
          ))}
        </div>
      </div>

      <div style={{ maxWidth: 600, margin: "0 auto", padding: "16px 16px 80px" }}>
        {/* MEASURE VIEW */}
        {view === "measure" && (
          <div>
            {/* Athlete + Event picker */}
            <div
              style={{
                display: "flex",
                gap: 8,
                marginBottom: 16,
                flexWrap: "wrap",
              }}
            >
              <select
                value={selectedAthlete}
                onChange={(e) => setSelectedAthlete(e.target.value)}
                style={{ ...inputStyle, flex: 1, minWidth: 140 }}
              >
                <option value="">Select Athlete</option>
                {data.athletes.map((a) => (
                  <option key={a} value={a}>
                    {a}
                  </option>
                ))}
              </select>
              <select
                value={eventType}
                onChange={(e) => setEventType(e.target.value)}
                style={{ ...inputStyle, width: 110, flex: "none" }}
              >
                <option value="long">Long Jump</option>
                <option value="triple">Triple Jump</option>
              </select>
            </div>

            {/* Step indicator */}
            <div
              style={{
                background: COLORS.accentDim,
                border: `1px solid ${COLORS.accent}33`,
                borderRadius: 8,
                padding: "10px 16px",
                marginBottom: 16,
                fontFamily: "'JetBrains Mono', monospace",
                fontSize: 13,
                color: COLORS.accent,
                fontWeight: 600,
              }}
            >
              ▸ {STEP_LABELS[step]}
            </div>

            {/* Upload */}
            {step === STEPS.UPLOAD && (
              <label
                style={{
                  display: "flex",
                  flexDirection: "column",
                  alignItems: "center",
                  justifyContent: "center",
                  gap: 12,
                  border: `2px dashed ${COLORS.border}`,
                  borderRadius: 12,
                  padding: "48px 20px",
                  cursor: "pointer",
                  transition: "border-color 0.2s",
                }}
              >
                <div style={{ fontSize: 40, lineHeight: 1 }}>📷</div>
                <span
                  style={{
                    color: COLORS.textMuted,
                    fontSize: 14,
                    fontWeight: 500,
                  }}
                >
                  Tap to take a photo or upload
                </span>
                <span style={{ color: COLORS.textMuted, fontSize: 12 }}>
                  Include tape measure in frame
                </span>
                <input
                  type="file"
                  accept="image/*"
                  capture="environment"
                  onChange={handleFile}
                  style={{ display: "none" }}
                />
              </label>
            )}

            {/* Image with overlay */}
            {imgSrc && (
              <div
                style={{
                  position: "relative",
                  borderRadius: 10,
                  overflow: "hidden",
                  marginBottom: 16,
                  cursor: "crosshair",
                  touchAction: "none",
                  userSelect: "none",
                  WebkitUserSelect: "none",
                }}
                onClick={handleClick}
                onTouchEnd={handleTouchEnd}
              >
                <img
                  ref={imgRef}
                  src={imgSrc}
                  onLoad={handleImgLoad}
                  style={{
                    display: "block",
                    width: "100%",
                    height: "auto",
                    pointerEvents: "none",
                  }}
                  draggable={false}
                />
                {renderOverlay()}
              </div>
            )}

            {/* Cal distance input */}
            {step === STEPS.CAL_DIST && (
              <div style={{ display: "flex", gap: 8, marginBottom: 16 }}>
                <input
                  type="number"
                  inputMode="decimal"
                  placeholder="Distance in cm"
                  value={calDist}
                  onChange={(e) => setCalDist(e.target.value)}
                  autoFocus
                  style={{ ...inputStyle, flex: 1 }}
                />
                <button onClick={handleCalSubmit} style={btnStyle(COLORS.cal)}>
                  Set
                </button>
              </div>
            )}

            {/* Review */}
            {step === STEPS.REVIEW && resultCm !== null && (
              <div
                style={{
                  background: isFoul ? COLORS.foulDim : COLORS.fairDim,
                  border: `1px solid ${isFoul ? COLORS.foul : COLORS.fair}44`,
                  borderRadius: 12,
                  padding: 20,
                  marginBottom: 16,
                }}
              >
                <div
                  style={{
                    display: "flex",
                    alignItems: "baseline",
                    gap: 8,
                    marginBottom: 12,
                  }}
                >
                  <span
                    style={{
                      fontFamily: "'JetBrains Mono', monospace",
                      fontSize: 36,
                      fontWeight: 700,
                      color: isFoul ? COLORS.foul : COLORS.fair,
                    }}
                  >
                    {resultCm.toFixed(1)}
                  </span>
                  <span
                    style={{
                      fontFamily: "'JetBrains Mono', monospace",
                      fontSize: 16,
                      color: COLORS.textMuted,
                    }}
                  >
                    cm
                  </span>
                  <span
                    style={{
                      fontFamily: "'JetBrains Mono', monospace",
                      fontSize: 12,
                      fontWeight: 700,
                      background: isFoul ? COLORS.foul : COLORS.fair,
                      color: "#000",
                      padding: "3px 8px",
                      borderRadius: 4,
                      marginLeft: 8,
                    }}
                  >
                    {isFoul ? "FOUL" : "FAIR"}
                  </span>
                </div>

                <button
                  onClick={() => setIsFoul(!isFoul)}
                  style={{
                    background: "transparent",
                    border: `1px solid ${COLORS.border}`,
                    color: COLORS.textMuted,
                    borderRadius: 6,
                    padding: "6px 12px",
                    fontSize: 11,
                    cursor: "pointer",
                    fontFamily: "'JetBrains Mono', monospace",
                    marginBottom: 12,
                    display: "block",
                  }}
                >
                  Toggle → {isFoul ? "Mark Fair" : "Mark Foul"}
                </button>

                <div style={{ marginBottom: 12 }}>
                  <input
                    type="number"
                    inputMode="decimal"
                    placeholder="Jump distance (m) — optional"
                    value={jumpDist}
                    onChange={(e) => setJumpDist(e.target.value)}
                    style={inputStyle}
                  />
                </div>

                <div style={{ display: "flex", gap: 8 }}>
                  <button
                    onClick={saveJump}
                    disabled={!selectedAthlete}
                    style={{
                      ...btnStyle(COLORS.fair),
                      flex: 1,
                      opacity: selectedAthlete ? 1 : 0.4,
                    }}
                  >
                    {selectedAthlete ? "Save Jump" : "Select athlete first"}
                  </button>
                  <button
                    onClick={resetMeasure}
                    style={{ ...btnStyle(COLORS.textMuted), flex: "none" }}
                  >
                    Redo
                  </button>
                </div>
              </div>
            )}

            {/* Undo / Reset */}
            {step !== STEPS.UPLOAD && step !== STEPS.REVIEW && (
              <div style={{ display: "flex", gap: 8 }}>
                <button
                  onClick={() => {
                    if (step === STEPS.CAL_PT2) {
                      setCalPt1(null);
                      setStep(STEPS.CAL_PT1);
                    } else if (step === STEPS.CAL_DIST) {
                      setCalPt2(null);
                      setStep(STEPS.CAL_PT2);
                    } else if (step === STEPS.MARK_FOUL) {
                      setCalDist("");
                      setStep(STEPS.CAL_DIST);
                    } else if (step === STEPS.MARK_TOE) {
                      setFoulPt(null);
                      setStep(STEPS.MARK_FOUL);
                    }
                  }}
                  style={{
                    ...btnStyle(COLORS.textMuted),
                    fontSize: 12,
                    padding: "8px 16px",
                  }}
                >
                  ← Undo
                </button>
                <button
                  onClick={resetMeasure}
                  style={{
                    ...btnStyle(COLORS.textMuted),
                    fontSize: 12,
                    padding: "8px 16px",
                    opacity: 0.6,
                  }}
                >
                  Reset All
                </button>
              </div>
            )}
          </div>
        )}

        {/* LOG VIEW */}
        {view === "log" && (
          <div>
            <div
              style={{
                display: "flex",
                justifyContent: "space-between",
                alignItems: "center",
                marginBottom: 16,
                gap: 8,
                flexWrap: "wrap",
              }}
            >
              <select
                value={filterAthlete}
                onChange={(e) => setFilterAthlete(e.target.value)}
                style={{ ...inputStyle, flex: 1, minWidth: 140 }}
              >
                <option value="">All Athletes</option>
                {data.athletes.map((a) => (
                  <option key={a} value={a}>
                    {a}
                  </option>
                ))}
              </select>
              {data.jumps.length > 0 && (
                <button
                  onClick={exportCSV}
                  style={{
                    ...btnStyle(COLORS.textMuted),
                    fontSize: 11,
                    padding: "8px 14px",
                  }}
                >
                  Export CSV
                </button>
              )}
            </div>

            <div
              style={{
                fontFamily: "'JetBrains Mono', monospace",
                fontSize: 12,
                color: COLORS.textMuted,
                marginBottom: 12,
                textTransform: "uppercase",
                letterSpacing: "0.08em",
              }}
            >
              {data.jumps.filter((j) => !filterAthlete || j.athlete === filterAthlete).length}{" "}
              jump
              {data.jumps.filter((j) => !filterAthlete || j.athlete === filterAthlete).length !== 1
                ? "s"
                : ""}{" "}
              recorded
            </div>

            {[...data.jumps]
              .filter((j) => !filterAthlete || j.athlete === filterAthlete)
              .reverse()
              .map((j) => (
                <div
                  key={j.id}
                  style={{
                    background: COLORS.surface,
                    border: `1px solid ${COLORS.border}`,
                    borderRadius: 10,
                    padding: "14px 16px",
                    marginBottom: 8,
                    display: "flex",
                    alignItems: "center",
                    justifyContent: "space-between",
                  }}
                >
                  <div>
                    <div
                      style={{
                        fontWeight: 600,
                        fontSize: 15,
                        marginBottom: 4,
                      }}
                    >
                      {j.athlete}
                    </div>
                    <div
                      style={{
                        fontFamily: "'JetBrains Mono', monospace",
                        fontSize: 12,
                        color: COLORS.textMuted,
                      }}
                    >
                      {j.event === "triple" ? "TJ" : "LJ"} ·{" "}
                      {new Date(j.timestamp).toLocaleDateString()} ·{" "}
                      {new Date(j.timestamp).toLocaleTimeString([], {
                        hour: "2-digit",
                        minute: "2-digit",
                      })}
                      {j.jumpDistM ? ` · ${j.jumpDistM}m` : ""}
                    </div>
                  </div>
                  <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
                    <div style={{ textAlign: "right" }}>
                      <div
                        style={{
                          fontFamily: "'JetBrains Mono', monospace",
                          fontSize: 20,
                          fontWeight: 700,
                          color: j.isFoul ? COLORS.foul : COLORS.fair,
                        }}
                      >
                        {j.placementCm}
                      </div>
                      <div
                        style={{
                          fontFamily: "'JetBrains Mono', monospace",
                          fontSize: 10,
                          fontWeight: 700,
                          color: j.isFoul ? COLORS.foul : COLORS.fair,
                        }}
                      >
                        {j.isFoul ? "FOUL" : "FAIR"} cm
                      </div>
                    </div>
                    <button
                      onClick={() => deleteJump(j.id)}
                      style={{
                        background: "transparent",
                        border: "none",
                        color: COLORS.textMuted,
                        cursor: "pointer",
                        fontSize: 16,
                        padding: 4,
                        lineHeight: 1,
                        opacity: 0.5,
                      }}
                    >
                      ×
                    </button>
                  </div>
                </div>
              ))}
            {data.jumps.length === 0 && (
              <div
                style={{
                  textAlign: "center",
                  color: COLORS.textMuted,
                  padding: 40,
                  fontSize: 14,
                }}
              >
                No jumps recorded yet. Go to Measure to get started.
              </div>
            )}
          </div>
        )}

        {/* ATHLETES VIEW */}
        {view === "athletes" && (
          <div>
            {/* Add athlete */}
            <div style={{ display: "flex", gap: 8, marginBottom: 24 }}>
              <input
                type="text"
                placeholder="New athlete name"
                value={newAthlete}
                onChange={(e) => setNewAthlete(e.target.value)}
                onKeyDown={(e) => e.key === "Enter" && addAthlete()}
                style={{ ...inputStyle, flex: 1 }}
              />
              <button onClick={addAthlete} style={btnStyle()}>
                Add
              </button>
            </div>

            {data.athletes.map((name) => {
              const stats = getAthleteStats(name);
              return (
                <div
                  key={name}
                  style={{
                    background: COLORS.surface,
                    border: `1px solid ${COLORS.border}`,
                    borderRadius: 12,
                    padding: 18,
                    marginBottom: 12,
                  }}
                >
                  <div
                    style={{
                      display: "flex",
                      justifyContent: "space-between",
                      alignItems: "start",
                      marginBottom: 12,
                    }}
                  >
                    <div style={{ fontWeight: 600, fontSize: 17 }}>{name}</div>
                    <button
                      onClick={() => {
                        if (
                          confirm(
                            `Delete ${name} and all their jumps?`
                          )
                        )
                          deleteAthlete(name);
                      }}
                      style={{
                        background: "transparent",
                        border: "none",
                        color: COLORS.textMuted,
                        cursor: "pointer",
                        fontSize: 14,
                        opacity: 0.5,
                      }}
                    >
                      ×
                    </button>
                  </div>
                  {stats ? (
                    <>
                      <div
                        style={{
                          display: "flex",
                          gap: 16,
                          marginBottom: 12,
                          flexWrap: "wrap",
                        }}
                      >
                        {[
                          ["Jumps", stats.total],
                          [
                            "Avg Behind",
                            stats.avgPlacement === "—"
                              ? "—"
                              : `${stats.avgPlacement}cm`,
                          ],
                          ["Foul Rate", `${stats.foulRate}%`],
                          ...(stats.stdDev
                            ? [["Std Dev", `${stats.stdDev}cm`]]
                            : []),
                        ].map(([label, val]) => (
                          <div key={label}>
                            <div
                              style={{
                                fontFamily: "'JetBrains Mono', monospace",
                                fontSize: 10,
                                color: COLORS.textMuted,
                                textTransform: "uppercase",
                                letterSpacing: "0.08em",
                                marginBottom: 2,
                              }}
                            >
                              {label}
                            </div>
                            <div
                              style={{
                                fontFamily: "'JetBrains Mono', monospace",
                                fontSize: 18,
                                fontWeight: 700,
                              }}
                            >
                              {val}
                            </div>
                          </div>
                        ))}
                      </div>
                      {stats.chartData.length >= 2 && (
                        <div>
                          <div
                            style={{
                              fontFamily: "'JetBrains Mono', monospace",
                              fontSize: 10,
                              color: COLORS.textMuted,
                              textTransform: "uppercase",
                              letterSpacing: "0.08em",
                              marginBottom: 6,
                            }}
                          >
                            Placement Trend
                          </div>
                          <MiniChart
                            data={stats.chartData}
                            width={Math.min(
                              340,
                              typeof window !== "undefined"
                                ? window.innerWidth - 100
                                : 300
                            )}
                            height={70}
                          />
                        </div>
                      )}
                    </>
                  ) : (
                    <div style={{ color: COLORS.textMuted, fontSize: 13 }}>
                      No jumps yet
                    </div>
                  )}
                </div>
              );
            })}

            {data.athletes.length === 0 && (
              <div
                style={{
                  textAlign: "center",
                  color: COLORS.textMuted,
                  padding: 40,
                  fontSize: 14,
                }}
              >
                Add athletes above to start tracking.
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
