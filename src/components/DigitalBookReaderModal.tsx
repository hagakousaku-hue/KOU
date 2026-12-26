import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  BookOpen,
  ChevronLeft,
  ChevronRight,
  FileText,
  Grid3X3,
  Loader2,
  Maximize2,
  Minimize2,
  X,
  ZoomIn,
  ZoomOut,
} from 'lucide-react';
import { AnimatePresence, motion, useReducedMotion } from 'motion/react';
import {
  fetchDigitalBookPage,
  getCachedDigitalBookPage,
} from '../lib/digitalBooks';
import type { DigitalBook, DigitalBookPage } from '../types/blog';

interface DigitalBookReaderModalProps {
  book: DigitalBook | null;
  onClose: () => void;
}

interface SpreadSlot {
  /** Pages in reading order (1-based). Length 1 for cover/back or single mode; length 2 for interior spread. */
  pages: number[];
}

interface PageTurnAnim {
  id: number;
  fromPages: number[];
  toPages: number[];
  visualFlipDir: 'to-left' | 'to-right';
  isForward: boolean;
  mode: 'spread' | 'single' | 'cover-bridge';
}

function getVisualOrder(pages: number[], isRtl: boolean): number[] {
  if (pages.length === 2) {
    return isRtl ? [pages[1], pages[0]] : [pages[0], pages[1]];
  }
  return pages;
}

function buildSpreads(totalPages: number, isSpreadMode: boolean): SpreadSlot[] {
  const safeTotal = Math.max(1, totalPages);
  if (!isSpreadMode || safeTotal === 1) {
    return Array.from({ length: safeTotal }, (_, i) => ({ pages: [i + 1] }));
  }

  const slots: SpreadSlot[] = [{ pages: [1] }];
  let cursor = 2;
  while (cursor <= safeTotal) {
    if (cursor + 1 <= safeTotal) {
      slots.push({ pages: [cursor, cursor + 1] });
      cursor += 2;
    } else {
      slots.push({ pages: [cursor] });
      cursor += 1;
    }
  }
  return slots;
}

function getPageAspect(
  pagesMap: Record<number, DigitalBookPage | null>,
  pageNum?: number,
): number {
  const p = pageNum ? pagesMap[pageNum] : null;
  if (p && p.width > 0 && p.height > 0) {
    return p.width / p.height;
  }
  return 210 / 297;
}

function BookSheetFace({
  bookId,
  pageNumber,
  pageData,
  isLoading,
  side,
  className = '',
}: {
  bookId: string;
  pageNumber: number;
  pageData: DigitalBookPage | null;
  isLoading: boolean;
  side: 'left' | 'right' | 'single';
  className?: string;
}) {
  const gutterOverlay =
    side === 'left'
      ? 'bg-gradient-to-l from-black/[0.18] via-black/[0.04] to-transparent w-9 right-0'
      : side === 'right'
        ? 'bg-gradient-to-r from-black/[0.18] via-black/[0.04] to-transparent w-9 left-0'
        : '';

  const outerEdgeOverlay =
    side === 'left'
      ? 'bg-gradient-to-r from-black/[0.05] to-transparent w-3 left-0'
      : side === 'right'
        ? 'bg-gradient-to-l from-black/[0.05] to-transparent w-3 right-0'
        : '';

  return (
    <div
      data-book-page={`${bookId}-${pageNumber}`}
      className={`relative w-full h-full bg-[#FCFBF8] overflow-hidden select-none flex items-center justify-center ${className}`}
    >
      {pageData ? (
        <img
          src={pageData.dataUrl}
          alt={`ページ ${pageNumber}`}
          draggable={false}
          className="w-full h-full object-contain block pointer-events-none"
        />
      ) : isLoading ? (
        <div className="flex flex-col items-center justify-center gap-2 text-stone-400 px-8 py-12">
          <Loader2 className="w-5 h-5 animate-spin" />
          <span className="text-[11px] font-mono-tabular">P.{pageNumber}</span>
        </div>
      ) : (
        <div className="flex flex-col items-center justify-center gap-2 text-stone-400 px-8 py-12 text-center">
          <FileText className="w-6 h-6 opacity-50" />
          <span className="text-xs">
            ページ {pageNumber} を読み込めませんでした
          </span>
        </div>
      )}

      {gutterOverlay && (
        <div
          aria-hidden="true"
          className={`pointer-events-none absolute inset-y-0 ${gutterOverlay}`}
        />
      )}
      {outerEdgeOverlay && (
        <div
          aria-hidden="true"
          className={`pointer-events-none absolute inset-y-0 ${outerEdgeOverlay}`}
        />
      )}
    </div>
  );
}

const SPREAD_FLIP_DURATION = 0.62;
const SINGLE_FLIP_DURATION = 0.48;
const COVER_BRIDGE_DURATION = 0.48;
const PAGE_FLIP_EASE: [number, number, number, number] = [0.34, 0.04, 0.22, 1];

export function DigitalBookReaderModal({
  book,
  onClose,
}: DigitalBookReaderModalProps) {
  const prefersReducedMotion = useReducedMotion();
  const containerRef = useRef<HTMLDivElement | null>(null);
  const touchStartRef = useRef<{ x: number; y: number } | null>(null);
  const flipTimerRef = useRef<number | null>(null);
  const flipIdCounterRef = useRef(0);

  const [isDesktopViewport, setIsDesktopViewport] = useState<boolean>(() => {
    if (typeof window === 'undefined') return true;
    return window.matchMedia('(min-width: 768px)').matches;
  });
  const [userSpreadPref, setUserSpreadPref] = useState<boolean>(true);
  const [isZoomed, setIsZoomed] = useState(false);
  const [isFullscreen, setIsFullscreen] = useState(false);
  const [showPagePicker, setShowPagePicker] = useState(false);

  const [currentPage, setCurrentPage] = useState(1);
  const [turnAnim, setTurnAnim] = useState<PageTurnAnim | null>(null);
  const [pagesMap, setPagesMap] = useState<Record<number, DigitalBookPage | null>>({});
  const [loadingMap, setLoadingMap] = useState<Record<number, boolean>>({});

  const isSpreadActive = isDesktopViewport && userSpreadPref;
  const isRtl = book?.readingDirection === 'rtl';

  const clearFlipTimer = useCallback(() => {
    if (flipTimerRef.current !== null) {
      window.clearTimeout(flipTimerRef.current);
      flipTimerRef.current = null;
    }
  }, []);

  useEffect(() => clearFlipTimer, [clearFlipTimer]);

  useEffect(() => {
    if (typeof window === 'undefined') return;
    const mq = window.matchMedia('(min-width: 768px)');
    const handleChange = (e: MediaQueryListEvent) => setIsDesktopViewport(e.matches);
    setIsDesktopViewport(mq.matches);
    mq.addEventListener('change', handleChange);
    return () => mq.removeEventListener('change', handleChange);
  }, []);

  // Reset reader state when opening a different book
  useEffect(() => {
    if (!book) return;
    clearFlipTimer();
    setTurnAnim(null);
    setCurrentPage(1);
    setIsZoomed(false);
    setShowPagePicker(false);
    const initialMap: Record<number, DigitalBookPage | null> = {};
    for (let i = 1; i <= book.pageCount; i += 1) {
      const cached = getCachedDigitalBookPage(book.id, i);
      if (cached) initialMap[i] = cached;
    }
    setPagesMap(initialMap);
    setLoadingMap({});
  }, [book?.id, book?.pageCount, clearFlipTimer]);

  // Lock page scroll while modal is open
  useEffect(() => {
    if (!book) return;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => {
      document.body.style.overflow = prevOverflow;
    };
  }, [book]);

  useEffect(() => {
    const handleFsChange = () => {
      setIsFullscreen(Boolean(document.fullscreenElement));
    };
    document.addEventListener('fullscreenchange', handleFsChange);
    return () => document.removeEventListener('fullscreenchange', handleFsChange);
  }, []);

  const spreads = useMemo(() => {
    if (!book) return [];
    return buildSpreads(book.pageCount, isSpreadActive);
  }, [book, isSpreadActive]);

  const activeSpreadIndex = useMemo(() => {
    if (spreads.length === 0) return 0;
    const found = spreads.findIndex((s) => s.pages.includes(currentPage));
    return found >= 0 ? found : 0;
  }, [spreads, currentPage]);

  const activeSpread = spreads[activeSpreadIndex] ?? { pages: [1] };

  // Fetch visible pages + prefetch neighboring spreads for instant page turns
  useEffect(() => {
    if (!book) return;
    let active = true;
    const targets = new Set<number>();

    const addSpreadPages = (idx: number) => {
      const s = spreads[idx];
      if (!s) return;
      for (const p of s.pages) targets.add(p);
    };

    addSpreadPages(activeSpreadIndex);
    addSpreadPages(activeSpreadIndex + 1);
    addSpreadPages(activeSpreadIndex - 1);
    addSpreadPages(activeSpreadIndex + 2);

    targets.forEach((pageNum) => {
      if (pageNum < 1 || pageNum > book.pageCount) return;
      if (pagesMap[pageNum] !== undefined) return;
      if (loadingMap[pageNum]) return;

      const cached = getCachedDigitalBookPage(book.id, pageNum);
      if (cached) {
        setPagesMap((prev) => ({ ...prev, [pageNum]: cached }));
        return;
      }

      setLoadingMap((prev) => ({ ...prev, [pageNum]: true }));
      void fetchDigitalBookPage(book.id, pageNum).then((result) => {
        if (!active) return;
        setPagesMap((prev) => ({ ...prev, [pageNum]: result }));
        setLoadingMap((prev) => {
          const next = { ...prev };
          delete next[pageNum];
          return next;
        });
      });
    });

    return () => {
      active = false;
    };
  }, [book, spreads, activeSpreadIndex]);

  const triggerTurn = useCallback(
    (fromSpreadIdx: number, toSpreadIdx: number) => {
      if (!book) return;
      if (toSpreadIdx < 0 || toSpreadIdx >= spreads.length) return;
      if (fromSpreadIdx === toSpreadIdx) return;

      const fromSlot = spreads[fromSpreadIdx] ?? { pages: [currentPage] };
      const toSlot = spreads[toSpreadIdx];
      const isForward = toSpreadIdx > fromSpreadIdx;

      setCurrentPage(toSlot.pages[0]);
      setIsZoomed(false);

      if (prefersReducedMotion || isZoomed) {
        clearFlipTimer();
        setTurnAnim(null);
        return;
      }

      const fromVisual = getVisualOrder(fromSlot.pages, isRtl);
      const toVisual = getVisualOrder(toSlot.pages, isRtl);

      // In LTR forward turns the right leaf over to the left; RTL mirrors it.
      const visualFlipDir: 'to-left' | 'to-right' = isRtl
        ? isForward
          ? 'to-right'
          : 'to-left'
        : isForward
          ? 'to-left'
          : 'to-right';

      let mode: PageTurnAnim['mode'] = 'cover-bridge';
      let durationMs = COVER_BRIDGE_DURATION * 1000;
      if (!isSpreadActive && fromVisual.length === 1 && toVisual.length === 1) {
        mode = 'single';
        durationMs = SINGLE_FLIP_DURATION * 1000;
      } else if (fromVisual.length === 2 && toVisual.length === 2) {
        mode = 'spread';
        durationMs = SPREAD_FLIP_DURATION * 1000;
      }

      clearFlipTimer();
      flipIdCounterRef.current += 1;
      const animId = flipIdCounterRef.current;

      setTurnAnim({
        id: animId,
        fromPages: fromVisual,
        toPages: toVisual,
        visualFlipDir,
        isForward,
        mode,
      });

      flipTimerRef.current = window.setTimeout(() => {
        setTurnAnim((curr) => (curr && curr.id === animId ? null : curr));
        flipTimerRef.current = null;
      }, durationMs + 40);
    },
    [book, spreads, currentPage, prefersReducedMotion, isZoomed, isRtl, isSpreadActive, clearFlipTimer],
  );

  const canGoPrev = activeSpreadIndex > 0;
  const canGoNext = activeSpreadIndex < spreads.length - 1;

  const goNext = useCallback(() => {
    if (canGoNext) triggerTurn(activeSpreadIndex, activeSpreadIndex + 1);
  }, [canGoNext, triggerTurn, activeSpreadIndex]);

  const goPrev = useCallback(() => {
    if (canGoPrev) triggerTurn(activeSpreadIndex, activeSpreadIndex - 1);
  }, [canGoPrev, triggerTurn, activeSpreadIndex]);

  const handleJumpToPage = useCallback(
    (pageNum: number) => {
      if (!book) return;
      const clamped = Math.max(1, Math.min(book.pageCount, pageNum));
      const targetSpreadIdx = spreads.findIndex((s) => s.pages.includes(clamped));
      setShowPagePicker(false);
      if (targetSpreadIdx >= 0 && targetSpreadIdx !== activeSpreadIndex) {
        triggerTurn(activeSpreadIndex, targetSpreadIdx);
      } else {
        setCurrentPage(clamped);
        setIsZoomed(false);
      }
    },
    [book, spreads, activeSpreadIndex, triggerTurn],
  );

  // Keyboard shortcuts
  useEffect(() => {
    if (!book) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        if (showPagePicker) {
          setShowPagePicker(false);
        } else {
          onClose();
        }
        return;
      }
      if (e.key === 'ArrowRight') {
        e.preventDefault();
        if (isRtl) goPrev();
        else goNext();
      } else if (e.key === 'ArrowLeft') {
        e.preventDefault();
        if (isRtl) goNext();
        else goPrev();
      } else if (e.key === 'Home') {
        e.preventDefault();
        handleJumpToPage(1);
      } else if (e.key === 'End') {
        e.preventDefault();
        handleJumpToPage(book.pageCount);
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [book, isRtl, goNext, goPrev, handleJumpToPage, onClose, showPagePicker]);

  const handleToggleFullscreen = async () => {
    const el = containerRef.current;
    if (!el) return;
    try {
      if (document.fullscreenElement) {
        await document.exitFullscreen();
      } else if (el.requestFullscreen) {
        await el.requestFullscreen();
      }
    } catch {
      // Fullscreen unavailable in iframe/browser
    }
  };

  const handleTouchStart = (e: React.TouchEvent) => {
    if (isZoomed) return;
    const touch = e.touches[0];
    if (!touch) return;
    touchStartRef.current = { x: touch.clientX, y: touch.clientY };
  };

  const handleTouchEnd = (e: React.TouchEvent) => {
    if (isZoomed || !touchStartRef.current) return;
    const touch = e.changedTouches[0];
    if (!touch) return;
    const dx = touch.clientX - touchStartRef.current.x;
    const dy = touch.clientY - touchStartRef.current.y;
    touchStartRef.current = null;
    if (Math.abs(dx) < 42 || Math.abs(dx) < Math.abs(dy) * 1.2) return;

    if (dx < 0) {
      if (isRtl) goPrev();
      else goNext();
    } else {
      if (isRtl) goNext();
      else goPrev();
    }
  };

  if (!book) return null;

  const displayPagesInVisualOrder = getVisualOrder(activeSpread.pages, isRtl);

  const pageLabel =
    activeSpread.pages.length === 2
      ? `${activeSpread.pages[0]}–${activeSpread.pages[1]} / ${book.pageCount}`
      : `${activeSpread.pages[0]} / ${book.pageCount}`;

  const progressPct =
    book.pageCount > 1
      ? Math.round(
          ((activeSpread.pages[activeSpread.pages.length - 1] - 1) /
            (book.pageCount - 1)) *
            100,
        )
      : 100;

  // Left-side button action depends on binding direction
  const leftBtnDisabled = isRtl ? !canGoNext : !canGoPrev;
  const rightBtnDisabled = isRtl ? !canGoPrev : !canGoNext;
  const handleLeftBtn = isRtl ? goNext : goPrev;
  const handleRightBtn = isRtl ? goPrev : goNext;
  const leftBtnLabel = isRtl ? '次のページ' : '前のページ';
  const rightBtnLabel = isRtl ? '前のページ' : '次のページ';

  const getPageProps = (pageNum: number) => ({
    bookId: book.id,
    pageNumber: pageNum,
    pageData: pagesMap[pageNum] ?? null,
    isLoading: pagesMap[pageNum] === undefined || Boolean(loadingMap[pageNum]),
  });

  // Compute exact book box dimensions so the 3D turning leaf matches 1:1 with zero drift
  const refSinglePageNum =
    turnAnim?.mode === 'single'
      ? turnAnim.toPages[0]
      : displayPagesInVisualOrder[0] ?? 1;
  const singlePageAspect = getPageAspect(pagesMap, refSinglePageNum);

  const refSpreadLeftNum =
    turnAnim?.mode === 'spread'
      ? turnAnim.toPages[0]
      : displayPagesInVisualOrder[0] ?? 1;
  const spreadSingleAspect = getPageAspect(pagesMap, refSpreadLeftNum);
  const spreadAspect = spreadSingleAspect * 2;

  const isRenderingTwoPage =
    turnAnim?.mode === 'spread' ||
    (!turnAnim && displayPagesInVisualOrder.length === 2);

  return (
    <AnimatePresence>
      <motion.div
        ref={containerRef}
        role="dialog"
        aria-modal="true"
        aria-label={`${book.title} デジタル本リーダー`}
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        exit={{ opacity: 0 }}
        transition={{ duration: 0.2 }}
        className="fixed inset-0 z-50 flex flex-col bg-[#161513] text-[#F2F0EB]"
      >
        {/* Top Reader Toolbar */}
        <header className="h-14 px-3 sm:px-5 border-b border-white/10 bg-[#1B1A17]/95 backdrop-blur-sm flex items-center justify-between gap-2 shrink-0">
          <div className="min-w-0 flex items-center gap-2.5">
            <BookOpen className="w-4 h-4 text-stone-300 shrink-0 hidden sm:block" />
            <div className="min-w-0">
              <p className="text-xs sm:text-sm font-semibold text-[#F2F0EB] truncate">
                {book.title}
              </p>
              <p className="text-[11px] font-mono-tabular text-stone-400 leading-tight">
                {pageLabel}
                <span className="hidden sm:inline">
                  {' '}
                  · {isRtl ? '右開き' : '左開き'}
                </span>
              </p>
            </div>
          </div>

          <div className="flex items-center gap-1 sm:gap-1.5 shrink-0">
            {/* Desktop Spread / Single toggle */}
            {isDesktopViewport && book.pageCount > 1 && (
              <button
                type="button"
                onClick={() => {
                  clearFlipTimer();
                  setTurnAnim(null);
                  setUserSpreadPref((prev) => !prev);
                  setIsZoomed(false);
                }}
                className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg border border-white/15 text-[11px] font-medium text-stone-200 hover:bg-white/10 transition-colors whitespace-nowrap cursor-pointer"
                title="見開き表示と1ページ表示を切り替え"
              >
                {isSpreadActive ? (
                  <>
                    <FileText className="w-3.5 h-3.5" />
                    <span>1ページ表示</span>
                  </>
                ) : (
                  <>
                    <BookOpen className="w-3.5 h-3.5" />
                    <span>見開き表示</span>
                  </>
                )}
              </button>
            )}

            <button
              type="button"
              onClick={() => {
                clearFlipTimer();
                setTurnAnim(null);
                setIsZoomed((prev) => !prev);
              }}
              aria-label={isZoomed ? '全体表示に戻す' : '拡大して読む'}
              title={isZoomed ? '全体表示' : '拡大'}
              className="inline-flex items-center justify-center w-9 h-9 rounded-lg text-stone-200 hover:bg-white/10 transition-colors cursor-pointer"
            >
              {isZoomed ? (
                <ZoomOut className="w-4 h-4" />
              ) : (
                <ZoomIn className="w-4 h-4" />
              )}
            </button>

            <button
              type="button"
              onClick={() => setShowPagePicker((prev) => !prev)}
              aria-label="ページ一覧を開く"
              aria-expanded={showPagePicker}
              title="ページ一覧"
              className={`inline-flex items-center justify-center w-9 h-9 rounded-lg transition-colors cursor-pointer ${
                showPagePicker
                  ? 'bg-white/20 text-white'
                  : 'text-stone-200 hover:bg-white/10'
              }`}
            >
              <Grid3X3 className="w-4 h-4" />
            </button>

            <button
              type="button"
              onClick={handleToggleFullscreen}
              aria-label={isFullscreen ? '全画面を解除' : '全画面表示'}
              className="hidden sm:inline-flex items-center justify-center w-9 h-9 rounded-lg text-stone-200 hover:bg-white/10 transition-colors cursor-pointer"
            >
              {isFullscreen ? (
                <Minimize2 className="w-4 h-4" />
              ) : (
                <Maximize2 className="w-4 h-4" />
              )}
            </button>

            <button
              type="button"
              onClick={onClose}
              aria-label="本を閉じる"
              className="inline-flex items-center justify-center w-9 h-9 rounded-lg text-stone-200 hover:bg-white/15 transition-colors cursor-pointer"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        </header>

        {/* Main Reading Desk Stage */}
        <div
          className={`relative flex-1 min-h-0 flex items-center justify-center ${
            isZoomed
              ? 'overflow-auto items-start py-6 px-4'
              : 'overflow-hidden px-3 sm:px-14 py-3 sm:py-5'
          }`}
          onTouchStart={handleTouchStart}
          onTouchEnd={handleTouchEnd}
        >
          {/* Desktop side floating navigation arrows */}
          {!isZoomed && (
            <>
              <button
                type="button"
                disabled={leftBtnDisabled}
                onClick={handleLeftBtn}
                aria-label={leftBtnLabel}
                className="hidden md:flex items-center justify-center w-11 h-11 rounded-full border border-white/15 bg-[#1B1A17]/80 text-stone-100 hover:bg-white/15 disabled:opacity-20 disabled:cursor-default transition-all absolute left-4 top-1/2 -translate-y-1/2 z-20 cursor-pointer"
              >
                <ChevronLeft className="w-5 h-5" />
              </button>
              <button
                type="button"
                disabled={rightBtnDisabled}
                onClick={handleRightBtn}
                aria-label={rightBtnLabel}
                className="hidden md:flex items-center justify-center w-11 h-11 rounded-full border border-white/15 bg-[#1B1A17]/80 text-stone-100 hover:bg-white/15 disabled:opacity-20 disabled:cursor-default transition-all absolute right-4 top-1/2 -translate-y-1/2 z-20 cursor-pointer"
              >
                <ChevronRight className="w-5 h-5" />
              </button>
            </>
          )}

          {/* Physical 3D Book Stage */}
          {isZoomed ? (
            <div className="w-full flex flex-col md:flex-row items-center justify-center gap-2 md:gap-0">
              {displayPagesInVisualOrder.map((pageNum, idx) => {
                const isTwo = displayPagesInVisualOrder.length === 2;
                const side: 'left' | 'right' | 'single' = isTwo
                  ? idx === 0
                    ? 'left'
                    : 'right'
                  : 'single';
                return (
                  <div
                    key={pageNum}
                    className="w-full max-w-[960px] shadow-[0_24px_60px_rgba(0,0,0,0.52)] rounded-[3px] overflow-hidden"
                    style={{ aspectRatio: `${getPageAspect(pagesMap, pageNum)}` }}
                  >
                    <BookSheetFace {...getPageProps(pageNum)} side={side} />
                  </div>
                );
              })}
            </div>
          ) : (
            <div
              className="relative flex items-center justify-center w-full h-full"
              style={{ perspective: isRenderingTwoPage ? '2200px' : '1600px' }}
            >
              {/* CASE 1: Desktop Two-Page Spread Flip Animation */}
              {turnAnim?.mode === 'spread' ? (
                (() => {
                  const flippingToLeft = turnAnim.visualFlipDir === 'to-left';
                  const baseLeftNum = flippingToLeft
                    ? turnAnim.fromPages[0]
                    : turnAnim.toPages[0];
                  const baseRightNum = flippingToLeft
                    ? turnAnim.toPages[1]
                    : turnAnim.fromPages[1];
                  const leafFrontNum = flippingToLeft
                    ? turnAnim.fromPages[1]
                    : turnAnim.fromPages[0];
                  const leafBackNum = flippingToLeft
                    ? turnAnim.toPages[0]
                    : turnAnim.toPages[1];

                  return (
                    <div
                      key={`spread-anim-${turnAnim.id}`}
                      className="relative grid grid-cols-2 rounded-[4px] shadow-[0_28px_70px_rgba(0,0,0,0.62),0_4px_12px_rgba(0,0,0,0.35)] bg-[#ECEAE4]"
                      style={{
                        aspectRatio: `${spreadAspect}`,
                        height: `min(calc(100dvh - 160px), calc(90vw / ${spreadAspect}))`,
                        maxWidth: '90vw',
                        transformStyle: 'preserve-3d',
                      }}
                    >
                      {/* Stacked paper edge thickness */}
                      <div
                        aria-hidden="true"
                        className="pointer-events-none hidden sm:block absolute -left-[4px] inset-y-[3px] w-[4px] rounded-l-[2px] bg-[linear-gradient(to_right,#CFCBC2,#EAE6DD,#CFCBC2)] opacity-90"
                      />
                      <div
                        aria-hidden="true"
                        className="pointer-events-none hidden sm:block absolute -right-[4px] inset-y-[3px] w-[4px] rounded-r-[2px] bg-[linear-gradient(to_left,#CFCBC2,#EAE6DD,#CFCBC2)] opacity-90"
                      />

                      {/* Stationary Base Left Page */}
                      <div className="relative overflow-hidden rounded-l-[4px]">
                        <BookSheetFace {...getPageProps(baseLeftNum)} side="left" />
                        {/* Dynamic shadow cast across base left page */}
                        <motion.div
                          aria-hidden="true"
                          initial={{ opacity: flippingToLeft ? 0 : 0.42 }}
                          animate={{
                            opacity: flippingToLeft
                              ? [0, 0.08, 0.34, 0]
                              : [0.42, 0.16, 0],
                          }}
                          transition={{
                            duration: SPREAD_FLIP_DURATION,
                            ease: PAGE_FLIP_EASE,
                          }}
                          className="pointer-events-none absolute inset-0 bg-gradient-to-l from-black/55 via-black/15 to-transparent"
                        />
                      </div>

                      {/* Stationary Base Right Page */}
                      <div className="relative overflow-hidden rounded-r-[4px]">
                        <BookSheetFace {...getPageProps(baseRightNum)} side="right" />
                        {/* Dynamic shadow cast across base right page */}
                        <motion.div
                          aria-hidden="true"
                          initial={{ opacity: flippingToLeft ? 0.42 : 0 }}
                          animate={{
                            opacity: flippingToLeft
                              ? [0.42, 0.16, 0]
                              : [0, 0.08, 0.34, 0],
                          }}
                          transition={{
                            duration: SPREAD_FLIP_DURATION,
                            ease: PAGE_FLIP_EASE,
                          }}
                          className="pointer-events-none absolute inset-0 bg-gradient-to-r from-black/55 via-black/15 to-transparent"
                        />
                      </div>

                      {/* Turning 3D Leaf pivoted around the exact center spine */}
                      <motion.div
                        initial={{ rotateY: 0 }}
                        animate={{ rotateY: flippingToLeft ? -180 : 180 }}
                        transition={{
                          duration: SPREAD_FLIP_DURATION,
                          ease: PAGE_FLIP_EASE,
                        }}
                        style={{
                          position: 'absolute',
                          top: 0,
                          bottom: 0,
                          width: '50%',
                          ...(flippingToLeft
                            ? { right: 0, transformOrigin: 'left center' }
                            : { left: 0, transformOrigin: 'right center' }),
                          transformStyle: 'preserve-3d',
                          zIndex: 10,
                          willChange: 'transform',
                        }}
                      >
                        {/* Front of turning leaf */}
                        <div
                          className={`absolute inset-0 overflow-hidden shadow-[0_14px_38px_rgba(0,0,0,0.34)] ${
                            flippingToLeft ? 'rounded-r-[4px]' : 'rounded-l-[4px]'
                          }`}
                          style={{
                            backfaceVisibility: 'hidden',
                            WebkitBackfaceVisibility: 'hidden',
                          }}
                        >
                          <BookSheetFace
                            {...getPageProps(leafFrontNum)}
                            side={flippingToLeft ? 'right' : 'left'}
                          />
                          {/* Curved light & shading as paper bends over spine */}
                          <motion.div
                            aria-hidden="true"
                            initial={{ opacity: 0 }}
                            animate={{ opacity: [0, 0.28, 0.42] }}
                            transition={{
                              duration: SPREAD_FLIP_DURATION * 0.52,
                              ease: 'easeIn',
                            }}
                            className={`pointer-events-none absolute inset-0 ${
                              flippingToLeft
                                ? 'bg-gradient-to-r from-black/35 via-white/15 to-black/25'
                                : 'bg-gradient-to-l from-black/35 via-white/15 to-black/25'
                            }`}
                          />
                        </div>

                        {/* Back of turning leaf */}
                        <div
                          className={`absolute inset-0 overflow-hidden shadow-[0_14px_38px_rgba(0,0,0,0.34)] ${
                            flippingToLeft ? 'rounded-l-[4px]' : 'rounded-r-[4px]'
                          }`}
                          style={{
                            backfaceVisibility: 'hidden',
                            WebkitBackfaceVisibility: 'hidden',
                            transform: 'rotateY(180deg)',
                          }}
                        >
                          <BookSheetFace
                            {...getPageProps(leafBackNum)}
                            side={flippingToLeft ? 'left' : 'right'}
                          />
                          {/* Brightening sheen as page flattens onto desk */}
                          <motion.div
                            aria-hidden="true"
                            initial={{ opacity: 0.42 }}
                            animate={{ opacity: [0.42, 0.16, 0] }}
                            transition={{
                              duration: SPREAD_FLIP_DURATION,
                              ease: PAGE_FLIP_EASE,
                            }}
                            className={`pointer-events-none absolute inset-0 ${
                              flippingToLeft
                                ? 'bg-gradient-to-l from-black/30 via-white/12 to-black/15'
                                : 'bg-gradient-to-r from-black/30 via-white/12 to-black/15'
                            }`}
                          />
                        </div>
                      </motion.div>

                      {/* Center binding seam line */}
                      <div
                        aria-hidden="true"
                        className="pointer-events-none absolute inset-y-0 left-1/2 -translate-x-1/2 w-px bg-black/22 z-[5]"
                      />
                    </div>
                  );
                })()
              ) : turnAnim?.mode === 'single' ? (
                /* CASE 2: Mobile Single-Page Realistic Peel / Swing-Back */
                (() => {
                  const hingeLeft = turnAnim.visualFlipDir === 'to-left';
                  // Going forward peels the old page away; going backward swings the incoming page back into place
                  const peelOut = turnAnim.isForward;
                  const basePageNum = peelOut
                    ? turnAnim.toPages[0]
                    : turnAnim.fromPages[0];
                  const leafPageNum = peelOut
                    ? turnAnim.fromPages[0]
                    : turnAnim.toPages[0];

                  const openAngle =
                    peelOut
                      ? hingeLeft
                        ? -108
                        : 108
                      : isRtl
                        ? 108
                        : -108;

                  const leafOrigin = peelOut
                    ? hingeLeft
                      ? 'left center'
                      : 'right center'
                    : isRtl
                      ? 'right center'
                      : 'left center';

                  return (
                    <div
                      key={`single-anim-${turnAnim.id}`}
                      className="relative rounded-[4px] shadow-[0_24px_56px_rgba(0,0,0,0.56),0_4px_10px_rgba(0,0,0,0.3)] bg-[#ECEAE4]"
                      style={{
                        aspectRatio: `${singlePageAspect}`,
                        height: `min(calc(100dvh - 150px), calc(92vw / ${singlePageAspect}))`,
                        maxWidth: '92vw',
                        transformStyle: 'preserve-3d',
                      }}
                    >
                      {/* Stationary underlying page */}
                      <div className="relative w-full h-full overflow-hidden rounded-[4px]">
                        <BookSheetFace {...getPageProps(basePageNum)} side="single" />
                        <motion.div
                          aria-hidden="true"
                          initial={{ opacity: peelOut ? 0.36 : 0 }}
                          animate={{ opacity: peelOut ? 0 : 0.32 }}
                          transition={{
                            duration: SINGLE_FLIP_DURATION,
                            ease: PAGE_FLIP_EASE,
                          }}
                          className={`pointer-events-none absolute inset-0 ${
                            isRtl
                              ? 'bg-gradient-to-l from-black/45 via-black/15 to-transparent'
                              : 'bg-gradient-to-r from-black/45 via-black/15 to-transparent'
                          }`}
                        />
                      </div>

                      {/* Turning leaf swinging around the binding edge */}
                      <motion.div
                        initial={{ rotateY: peelOut ? 0 : openAngle, opacity: peelOut ? 1 : 0.92 }}
                        animate={{
                          rotateY: peelOut ? openAngle : 0,
                          opacity: peelOut ? [1, 1, 0] : [0.92, 1, 1],
                        }}
                        transition={{
                          duration: SINGLE_FLIP_DURATION,
                          ease: PAGE_FLIP_EASE,
                          opacity: {
                            duration: SINGLE_FLIP_DURATION,
                            times: [0, 0.72, 1],
                          },
                        }}
                        style={{
                          position: 'absolute',
                          inset: 0,
                          transformOrigin: leafOrigin,
                          backfaceVisibility: 'hidden',
                          WebkitBackfaceVisibility: 'hidden',
                          zIndex: 10,
                          willChange: 'transform, opacity',
                        }}
                        className="rounded-[4px] overflow-hidden shadow-[0_14px_38px_rgba(0,0,0,0.42)]"
                      >
                        <BookSheetFace {...getPageProps(leafPageNum)} side="single" />
                        <motion.div
                          aria-hidden="true"
                          initial={{ opacity: peelOut ? 0 : 0.36 }}
                          animate={{ opacity: peelOut ? 0.42 : 0 }}
                          transition={{
                            duration: SINGLE_FLIP_DURATION,
                            ease: PAGE_FLIP_EASE,
                          }}
                          className={`pointer-events-none absolute inset-0 ${
                            leafOrigin === 'left center'
                              ? 'bg-gradient-to-r from-black/30 via-transparent to-black/25'
                              : 'bg-gradient-to-l from-black/30 via-transparent to-black/25'
                          }`}
                        />
                      </motion.div>
                    </div>
                  );
                })()
              ) : turnAnim?.mode === 'cover-bridge' ? (
                /* CASE 3: Front Cover <-> Spread Opening / Closing Transition */
                <motion.div
                  key={`bridge-anim-${turnAnim.id}`}
                  initial={{
                    rotateY: turnAnim.visualFlipDir === 'to-left' ? 28 : -28,
                    scale: 0.95,
                    opacity: 0.4,
                  }}
                  animate={{ rotateY: 0, scale: 1, opacity: 1 }}
                  transition={{
                    duration: COVER_BRIDGE_DURATION,
                    ease: PAGE_FLIP_EASE,
                  }}
                  style={{
                    aspectRatio: `${
                      displayPagesInVisualOrder.length === 2
                        ? spreadAspect
                        : singlePageAspect
                    }`,
                    height:
                      displayPagesInVisualOrder.length === 2
                        ? `min(calc(100dvh - 160px), calc(90vw / ${spreadAspect}))`
                        : `min(calc(100dvh - 150px), calc(92vw / ${singlePageAspect}))`,
                    maxWidth:
                      displayPagesInVisualOrder.length === 2 ? '90vw' : '92vw',
                    transformOrigin:
                      turnAnim.visualFlipDir === 'to-left'
                        ? 'left center'
                        : 'right center',
                  }}
                  className={`relative rounded-[4px] shadow-[0_28px_70px_rgba(0,0,0,0.62),0_4px_12px_rgba(0,0,0,0.35)] bg-[#ECEAE4] ${
                    displayPagesInVisualOrder.length === 2
                      ? 'grid grid-cols-2'
                      : 'block'
                  }`}
                >
                  {displayPagesInVisualOrder.map((pageNum, idx) => {
                    const isTwo = displayPagesInVisualOrder.length === 2;
                    return (
                      <div
                        key={pageNum}
                        className={`relative w-full h-full overflow-hidden ${
                          isTwo
                            ? idx === 0
                              ? 'rounded-l-[4px]'
                              : 'rounded-r-[4px]'
                            : 'rounded-[4px]'
                        }`}
                      >
                        <BookSheetFace
                          {...getPageProps(pageNum)}
                          side={isTwo ? (idx === 0 ? 'left' : 'right') : 'single'}
                        />
                      </div>
                    );
                  })}
                  {displayPagesInVisualOrder.length === 2 && (
                    <div
                      aria-hidden="true"
                      className="pointer-events-none absolute inset-y-0 left-1/2 -translate-x-1/2 w-px bg-black/22"
                    />
                  )}
                </motion.div>
              ) : (
                /* RESTING BOOK STATE: Sharp static pages with spine, paper edges & intuitive click-to-turn */
                <div
                  className={`relative rounded-[4px] shadow-[0_28px_70px_rgba(0,0,0,0.62),0_4px_12px_rgba(0,0,0,0.35)] bg-[#ECEAE4] ${
                    displayPagesInVisualOrder.length === 2
                      ? 'grid grid-cols-2'
                      : 'block'
                  }`}
                  style={{
                    aspectRatio: `${
                      displayPagesInVisualOrder.length === 2
                        ? spreadAspect
                        : singlePageAspect
                    }`,
                    height:
                      displayPagesInVisualOrder.length === 2
                        ? `min(calc(100dvh - 160px), calc(90vw / ${spreadAspect}))`
                        : `min(calc(100dvh - 150px), calc(92vw / ${singlePageAspect}))`,
                    maxWidth:
                      displayPagesInVisualOrder.length === 2 ? '90vw' : '92vw',
                  }}
                >
                  {/* Stacked paper edge thickness */}
                  {displayPagesInVisualOrder.length === 2 ? (
                    <>
                      <div
                        aria-hidden="true"
                        className="pointer-events-none hidden sm:block absolute -left-[4px] inset-y-[3px] w-[4px] rounded-l-[2px] bg-[linear-gradient(to_right,#CFCBC2,#EAE6DD,#CFCBC2)] opacity-90"
                      />
                      <div
                        aria-hidden="true"
                        className="pointer-events-none hidden sm:block absolute -right-[4px] inset-y-[3px] w-[4px] rounded-r-[2px] bg-[linear-gradient(to_left,#CFCBC2,#EAE6DD,#CFCBC2)] opacity-90"
                      />
                    </>
                  ) : (
                    <div
                      aria-hidden="true"
                      className={`pointer-events-none absolute inset-y-[3px] w-[4px] opacity-85 ${
                        isRtl
                          ? '-left-[4px] rounded-l-[2px] bg-[linear-gradient(to_right,#CFCBC2,#EAE6DD,#CFCBC2)]'
                          : '-right-[4px] rounded-r-[2px] bg-[linear-gradient(to_left,#CFCBC2,#EAE6DD,#CFCBC2)]'
                      }`}
                    />
                  )}

                  {displayPagesInVisualOrder.map((pageNum, idx) => {
                    const isTwo = displayPagesInVisualOrder.length === 2;
                    return (
                      <div
                        key={pageNum}
                        className={`relative w-full h-full overflow-hidden ${
                          isTwo
                            ? idx === 0
                              ? 'rounded-l-[4px]'
                              : 'rounded-r-[4px]'
                            : 'rounded-[4px]'
                        }`}
                      >
                        <BookSheetFace
                          {...getPageProps(pageNum)}
                          side={isTwo ? (idx === 0 ? 'left' : 'right') : 'single'}
                        />
                      </div>
                    );
                  })}

                  {/* Center binding seam line on spread */}
                  {displayPagesInVisualOrder.length === 2 && (
                    <div
                      aria-hidden="true"
                      className="pointer-events-none absolute inset-y-0 left-1/2 -translate-x-1/2 w-px bg-black/22"
                    />
                  )}

                  {/* Click / tap outer halves of the book directly to flip pages */}
                  {!leftBtnDisabled && (
                    <button
                      type="button"
                      onClick={handleLeftBtn}
                      aria-label={leftBtnLabel}
                      className="absolute inset-y-0 left-0 w-[30%] cursor-pointer z-10 focus-visible:outline-2 focus-visible:outline-offset-[-4px] focus-visible:outline-[#93C5FD]"
                    />
                  )}
                  {!rightBtnDisabled && (
                    <button
                      type="button"
                      onClick={handleRightBtn}
                      aria-label={rightBtnLabel}
                      className="absolute inset-y-0 right-0 w-[30%] cursor-pointer z-10 focus-visible:outline-2 focus-visible:outline-offset-[-4px] focus-visible:outline-[#93C5FD]"
                    />
                  )}
                </div>
              )}
            </div>
          )}

          {/* Collapsible Page Jump Grid Overlay */}
          <AnimatePresence>
            {showPagePicker && (
              <motion.div
                initial={{ opacity: 0, y: 16 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: 12 }}
                transition={{ duration: 0.18 }}
                className="absolute inset-x-3 bottom-3 sm:inset-x-auto sm:right-5 sm:bottom-4 sm:w-[400px] max-h-[60vh] overflow-y-auto rounded-xl border border-white/15 bg-[#1F1E1B]/96 backdrop-blur-md p-4 shadow-2xl z-30"
              >
                <div className="flex items-center justify-between mb-3">
                  <p className="text-xs font-semibold text-stone-200">
                    ページを選択（全 {book.pageCount} ページ）
                  </p>
                  <button
                    type="button"
                    onClick={() => setShowPagePicker(false)}
                    className="p-1 text-stone-400 hover:text-white cursor-pointer"
                    aria-label="ページ一覧を閉じる"
                  >
                    <X className="w-4 h-4" />
                  </button>
                </div>
                <div className="grid grid-cols-5 sm:grid-cols-6 gap-2">
                  {Array.from({ length: book.pageCount }, (_, i) => i + 1).map(
                    (num) => {
                      const isActivePage = activeSpread.pages.includes(num);
                      return (
                        <button
                          key={num}
                          type="button"
                          onClick={() => handleJumpToPage(num)}
                          className={`min-h-[40px] rounded-md text-xs font-mono-tabular font-medium transition-colors cursor-pointer ${
                            isActivePage
                              ? 'bg-[#1E40AF] text-white'
                              : 'bg-white/8 text-stone-200 hover:bg-white/18'
                          }`}
                        >
                          {num}
                        </button>
                      );
                    },
                  )}
                </div>
              </motion.div>
            )}
          </AnimatePresence>
        </div>

        {/* Bottom Scrubber & Mobile Page Controls */}
        <footer className="px-3 sm:px-6 py-2.5 sm:py-3 border-t border-white/10 bg-[#1B1A17]/95 flex flex-col gap-2 shrink-0">
          {/* Mobile / Compact Progress Scrubber */}
          <div className="flex items-center gap-3 max-w-2xl w-full mx-auto">
            <button
              type="button"
              disabled={leftBtnDisabled}
              onClick={handleLeftBtn}
              aria-label={leftBtnLabel}
              className="inline-flex md:hidden items-center justify-center gap-1 min-h-[40px] px-3 rounded-lg border border-white/15 bg-white/5 text-xs font-medium text-stone-100 disabled:opacity-25 whitespace-nowrap shrink-0 cursor-pointer"
            >
              <ChevronLeft className="w-4 h-4" />
              <span>{isRtl ? '次へ' : '前へ'}</span>
            </button>

            <div className="flex-1 flex items-center gap-2.5 min-w-0">
              <span className="hidden sm:inline text-[11px] font-mono-tabular text-stone-400 whitespace-nowrap">
                {progressPct}%
              </span>
              <input
                type="range"
                min={1}
                max={book.pageCount}
                value={currentPage}
                onChange={(e) => handleJumpToPage(Number(e.target.value))}
                aria-label="ページ移動スライダー"
                dir={isRtl ? 'rtl' : 'ltr'}
                className="w-full accent-[#60A5FA] cursor-pointer"
              />
              <span className="hidden sm:inline text-[11px] font-mono-tabular text-stone-300 whitespace-nowrap">
                {pageLabel}
              </span>
            </div>

            <button
              type="button"
              disabled={rightBtnDisabled}
              onClick={handleRightBtn}
              aria-label={rightBtnLabel}
              className="inline-flex md:hidden items-center justify-center gap-1 min-h-[40px] px-3 rounded-lg border border-white/15 bg-white/5 text-xs font-medium text-stone-100 disabled:opacity-25 whitespace-nowrap shrink-0 cursor-pointer"
            >
              <span>{isRtl ? '前へ' : '次へ'}</span>
              <ChevronRight className="w-4 h-4" />
            </button>
          </div>
        </footer>
      </motion.div>
    </AnimatePresence>
  );
}
