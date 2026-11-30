import { Link } from "react-router-dom";
import { useState, useRef, useEffect } from "react";
import { initViewer } from "../js/viewer";

function getValidSource(source) {
  if (Array.isArray(source)) {
    const valid = source.filter((item) => typeof item === "string" && item.trim() !== "");
    return valid.length > 0 ? valid : null;
  }
  if (typeof source === "string" && source.trim() !== "") {
    return source.trim();
  }
  return null;
}

export default function Card({ model }) {
  const [isHovered, setIsHovered] = useState(false);
  const [isPreviewReady, setIsPreviewReady] = useState(false);
  const [thumbError, setThumbError] = useState(false);
  const canvasRef = useRef(null);
  const appRef = useRef(null);
  const pointerRef = useRef({ x: 0, y: 0 });

  const isVaultPreview = Boolean(model.isVaultPreview);
  const isVault = Boolean(model.isVault);
  const targetId = model.supabase_id || model.id;

  const validSrc = getValidSource(model.src);
  const validPreviewSrc = getValidSource(model.preview);
  const previewSrc = validPreviewSrc || validSrc;

  const hasSrc = Boolean(validSrc);
  const canPreview3D = Boolean(previewSrc) && !isVaultPreview && !isVault;

  const thumb = model.thumb?.trim() || "";
  const thumbUrl = thumb
    ? thumb.startsWith("http")
      ? thumb
      : import.meta.env.BASE_URL + `assets/${isVault && !thumb.includes("/") ? `thumbs/vault/${thumb}` : thumb}`
    : "";
  const firstSrc = Array.isArray(validSrc) ? validSrc[0] : validSrc;
  const isGltf = !firstSrc?.toLowerCase().match(/\.(ply|spz|splat|ksplat|sog)$/) && firstSrc?.toLowerCase().match(/\.(glb|gltf)$/);

  useEffect(() => {
    setThumbError(false);
  }, [thumbUrl]);

  useEffect(() => {
    if (!isHovered || !canPreview3D || !canvasRef.current) {
      return;
    }

    let isMounted = true;
    const controller = new AbortController();
    setIsPreviewReady(false);

    const previewModel = {
      ...model,
      src: previewSrc,
    };

    initViewer(previewModel, canvasRef.current, {
      mode: "preview",
      signal: controller.signal,
      initialPointer: pointerRef.current,
      onReady: () => {
        if (!isMounted || controller.signal.aborted) return;
        appRef.current?.setHoverPosition?.(pointerRef.current.x, pointerRef.current.y);
        setIsPreviewReady(true);
      },
    }).then((app) => {
      if (!app) return;
      if (isMounted && !controller.signal.aborted) {
        appRef.current = app;
        app.setHoverPosition?.(pointerRef.current.x, pointerRef.current.y);
      } else {
        app.destroy();
      }
    });

    return () => {
      isMounted = false;
      controller.abort();
      if (appRef.current) {
        appRef.current.destroy();
        appRef.current = null;
      }
      setIsPreviewReady(false);
    };
  }, [isHovered, canPreview3D, model, previewSrc]);

  const updatePointerFromEvent = (e) => {
    const rect = e.currentTarget.getBoundingClientRect();
    if (rect.width <= 0 || rect.height <= 0) return;

    const normX = Math.max(-1, Math.min(1, ((e.clientX - rect.left) / rect.width) * 2 - 1));
    const normY = Math.max(-1, Math.min(1, ((e.clientY - rect.top) / rect.height) * 2 - 1));
    pointerRef.current = { x: normX, y: normY };
    appRef.current?.setHoverPosition?.(normX, normY);
  };

  const handleMouseEnter = (e) => {
    if (!canPreview3D) return;
    updatePointerFromEvent(e);
    setIsHovered(true);
  };

  const handleMouseMove = (e) => {
    if (!canPreview3D) return;
    updatePointerFromEvent(e);
    if (!isHovered) setIsHovered(true);
  };

  const handleMouseLeave = () => {
    if (!canPreview3D) return;
    setIsHovered(false);
    setIsPreviewReady(false);
  };

  const vaultBadgeContent = isVaultPreview ? (
    <div
      className="absolute left-2 top-2 z-20 flex items-center gap-1 rounded-full border border-[#00cfcf]/40 bg-black/70 px-2 py-1 text-[10px] font-semibold uppercase tracking-wider text-[#00cfcf] shadow-lg backdrop-blur-md"
      title="Vault Protected Gem"
    >
      <svg
        xmlns="http://www.w3.org/2000/svg"
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        strokeWidth="2"
        strokeLinecap="round"
        strokeLinejoin="round"
        className="h-3 w-3"
      >
        <rect width="18" height="11" x="3" y="11" rx="2" ry="2" />
        <path d="M7 11V7a5 5 0 0 1 10 0v4" />
      </svg>
      <span>Vault</span>
    </div>
  ) : null;

  const badgeContent = model.badgeColor ? (
    <div
      className="absolute right-2 top-2 z-20 flex h-[28px] w-[28px] items-center justify-center rounded-full border border-white/20 bg-black/60 shadow-lg backdrop-blur-md"
      title="Precious Gem"
    >
      <svg
        xmlns="http://www.w3.org/2000/svg"
        viewBox="0 0 24 24"
        fill={model.badgeColor}
        stroke="white"
        strokeWidth="1"
        strokeLinecap="round"
        strokeLinejoin="round"
        className="h-[15px] w-[15px]"
        style={{ filter: `drop-shadow(0 0 4px ${model.badgeColor})` }}
      >
        <path d="M6 3h12l4 6-10 13L2 9Z" />
        <path d="M11 3 8 9l4 13 4-13-3-6" />
        <path d="M2 9h20" />
      </svg>
    </div>
  ) : null;

  const thumbMarkup = isVaultPreview ? (
    <div className="relative flex aspect-square w-full items-center justify-center overflow-hidden bg-transparent">
      {vaultBadgeContent}
      {badgeContent}
      {thumb && !thumbError && (
        <img
          src={thumbUrl}
          alt={model.name}
          loading="lazy"
          onError={() => setThumbError(true)}
          className="block aspect-square w-full scale-[0.9] object-contain object-center opacity-75 blur-[5px] brightness-75 transition-all duration-200 group-hover:blur-[3px]"
        />
      )}
      <div className="pointer-events-none absolute inset-0 z-10 flex flex-col items-center justify-center gap-2 bg-black/25 text-white">
        <div className="flex h-12 w-12 items-center justify-center rounded-full border border-[#00cfcf]/40 bg-black/60 shadow-lg backdrop-blur-sm">
          <svg
            xmlns="http://www.w3.org/2000/svg"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="1.75"
            strokeLinecap="round"
            strokeLinejoin="round"
            className="h-6 w-6 text-[#00cfcf]"
          >
            <rect width="18" height="11" x="3" y="11" rx="2" ry="2" />
            <path d="M7 11V7a5 5 0 0 1 10 0v4" />
          </svg>
        </div>
        <span className="rounded-full bg-black/55 px-2.5 py-0.5 text-[11px] font-medium uppercase tracking-wider text-white/90 backdrop-blur-sm">
          Vault Specimen
        </span>
      </div>
    </div>
  ) : thumb && !thumbError ? (
    <div
      className="relative flex aspect-square w-full items-center justify-center overflow-hidden bg-transparent"
      onMouseEnter={handleMouseEnter}
      onMouseMove={handleMouseMove}
      onMouseLeave={handleMouseLeave}
    >
      {vaultBadgeContent}
      {badgeContent}
      <img
        src={thumbUrl}
        alt={model.name}
        loading="lazy"
        onError={() => setThumbError(true)}
        className={`block aspect-square w-full scale-[0.88] object-contain object-center mix-blend-screen transition-opacity duration-150 ease-out ${
          isHovered && isPreviewReady ? "opacity-0" : "opacity-100"
        }`}
      />
      {isHovered && canPreview3D && (
        <>
          <canvas
            ref={canvasRef}
            className={`pointer-events-none absolute inset-0 block h-full w-full select-none outline-none transition-opacity duration-150 ease-out ${
              isPreviewReady ? "opacity-100" : "opacity-0"
            }`}
          />
          {!isPreviewReady && (
            <div className="pointer-events-none absolute bottom-2.5 right-2.5 z-20 flex items-center gap-1.5 rounded-full border border-white/15 bg-black/70 px-2.5 py-1 text-[10px] font-medium text-white/85 backdrop-blur-md">
              <span className="h-2 w-2 animate-pulse rounded-full bg-cyan-400" />
              <span>Loading 3D…</span>
            </div>
          )}
        </>
      )}
    </div>
  ) : isGltf && hasSrc ? (
    <div className="relative flex aspect-square w-full items-center justify-center overflow-hidden bg-transparent">
      {vaultBadgeContent}
      {badgeContent}
      <canvas className="thumb3d block h-full w-full" data-src={firstSrc}></canvas>
    </div>
  ) : (
    <div className="relative flex aspect-square w-full items-center justify-center overflow-hidden bg-transparent">
      {vaultBadgeContent}
      {badgeContent}
      <div className="flex flex-col items-center gap-2 text-muted">
        <span>SPLAT</span>
      </div>
    </div>
  );

  if (!hasSrc && !isVaultPreview) {
    return (
      <div className="block overflow-hidden rounded-2xl border border-border bg-white/2 opacity-60">
        {thumbMarkup}
        <div className="p-3 pb-3.5">
          <div className="font-bold">{model.name} (Unavailable)</div>
          <div className="mt-1.5 block overflow-hidden text-ellipsis whitespace-nowrap text-[13px] leading-[1.35] text-muted">
            {model.description}
          </div>
        </div>
      </div>
    );
  }

  return (
    <Link
      to={`/viewer/${targetId}`}
      className="group block overflow-hidden rounded-2xl border border-border bg-white/2 text-inherit no-underline transition-all duration-150 hover:-translate-y-0.5 hover:border-border2"
    >
      {thumbMarkup}
      <div className="p-3 pb-3.5">
        <div className="font-bold">{model.name}</div>
        <div className="mt-1.5 block overflow-hidden text-ellipsis whitespace-nowrap text-[13px] leading-[1.35] text-muted">{model.description}</div>
        {model.tags && model.tags.length > 0 && (
          <div className="mt-2.5 flex flex-wrap gap-1.5">
            {model.tags.slice(0, 3).map((t) => (
              <span key={t} className="rounded-full border border-border bg-white/5 px-2 py-1 text-[11px] text-muted">
                {t}
              </span>
            ))}
          </div>
        )}
      </div>
    </Link>
  );
}
