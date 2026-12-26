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

function BookPageCanvas({
  bookId,
  pageNumber,
  pageData,
  isLoading,
  side,
  isSingleCentered,
  isZoomed,
}: {
  bookId: string;
  pageNumber: number;
  pageData: DigitalBookPage | null;
  isLoading: boolean;
  side: 'left' | 'right' | 'single';
  isSingleCentered: boolean;
  isZoomed: boolean;
}) {
  const gutterShadowClass =
    side === 'left'
      ? 'after:pointer-events-none after:content-[""] after:absolute after:inset-y-0 after:right-0 after:w-8 after:bg-gradient-to-l after:from-black/18 after:via-black/5 after:to-transparent'
      : side === 'right'
        ? 'after:pointer-events-none after:content-[""] after:absolute after:inset-y-0 after:left-0 after:w-8 after:bg-gradient-to-r after:from-black/18 after:via-black/5 after:to-transparent'
        : '';

  const radiusClass =
    side === 'left'
      ? 'rounded-l-[3px]'
      : side === 'right'
        ? 'rounded-r-[3px]'
        : 'rounded-[3px]';

  return (
    <div
      data-book-page={`${bookId}-${pageNumber}`}
      className={`relative bg-[#FCFBF8] overflow-hidden select-none flex items-center justify-center ${radiusClass} ${gutterShadowClass} ${
        isSingleCentered
          ? 'shadow-[0_24px_60px_rgba(0,0,0,0.52),0_2px_6px_rgba(0,0,0,0.3)]'
          : ''
      } ${
        isZoomed
          ? 'w-full max-w-[960px]'
          : side === 'single'
            ? 'max-h-[calc(100dvh-148px)] sm:max-h-[calc(100dvh-158px)] max-w-full'
            : 'max-h-[calc(100dvh-164px)] max-w-[46vw]'
      }`}
      style={{
        aspectRatio: pageData
          ? `${pageData.width} / ${pageData.height}`
          : '210 / 297',
      }}
    >
      {pageData ? (
        <img
          src={pageData.dataUrl}
          alt={`ページ ${pageNumber}`}
          draggable={false}
          className="w-full h-full object-contain block"
        />
      ) : isLoading ? (
        <div className="flex flex-col items-center justify-center gap-2 text-stone-400 px-8 py-12">
          <Loader2 className="w-5 h-5 animate-spin" />
          <span className="text-[11px] font-mono-tabular">
            P.{pageNumber}
          </span>
        </div>
      ) : (
        <div className="flex flex-col items-center justify-center gap-2 text-stone-400 px-8 py-12 text-center">
          <FileText className="w-6 h-6 opacity-50" />
          <span className="text-xs">
            ページ {pageNumber} を読み込めませんでした
          </span>
        </div>
      )}
    </div>
  );
}

export function DigitalBookReaderModal({
  book,
  onClose,
}: DigitalBookReaderModalProps) {
  const prefersReducedMotion = useReducedMotion();
  const containerRef = useRef<HTMLDivElement | null>(null);
  const touchStartRef = useRef<{ x: number; y: number } | null>(null);

  const [isDesktopViewport, setIsDesktopViewport] = useState<boolean>(() => {
    if (typeof window === 'undefined') return true;
    return window.matchMedia('(min-width: 768px)').matches;
  });
  const [userSpreadPref, setUserSpreadPref] = useState<boolean>(true);
  const [isZoomed, setIsZoomed] = useState(false);
  const [isFullscreen, setIsFullscreen] = useState(false);
  const [showPagePicker, setShowPagePicker] = useState(false);

  const [currentPage, setCurrentPage] = useState(1);
  const [turnDirection, setTurnDirection] = useState<1 | -1>(1);
  const [pagesMap, setPagesMap] = useState<Record<number, DigitalBookPage | null>>({});
  const [loadingMap, setLoadingMap] = useState<Record<number, boolean>>({});

  const isSpreadActive = isDesktopViewport && userSpreadPref;
  const isRtl = book?.readingDirection === 'rtl';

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
    setCurrentPage(1);
    setTurnDirection(1);
    setIsZoomed(false);
    setShowPagePicker(false);
    const initialMap: Record<number, DigitalBookPage | null> = {};
    for (let i = 1; i <= book.pageCount; i += 1) {
      const cached = getCachedDigitalBookPage(book.id, i);
      if (cached) initialMap[i] = cached;
    }
    setPagesMap(initialMap);
    setLoadingMap({});
  }, [book?.id, book?.pageCount]);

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

  const canGoPrev = activeSpreadIndex > 0;
  const canGoNext = activeSpreadIndex < spreads.length - 1;

  const goToSpread = useCallback(
    (nextIndex: number) => {
      if (nextIndex < 0 || nextIndex >= spreads.length) return;
      const dir: 1 | -1 = nextIndex >= activeSpreadIndex ? 1 : -1;
      setTurnDirection(dir);
      setCurrentPage(spreads[nextIndex].pages[0]);
      setIsZoomed(false);
    },
    [spreads, activeSpreadIndex],
  );

  const goNext = useCallback(() => {
    if (canGoNext) goToSpread(activeSpreadIndex + 1);
  }, [canGoNext, goToSpread, activeSpreadIndex]);

  const goPrev = useCallback(() => {
    if (canGoPrev) goToSpread(activeSpreadIndex - 1);
  }, [canGoPrev, goToSpread, activeSpreadIndex]);

  const handleJumpToPage = useCallback(
    (pageNum: number) => {
      if (!book) return;
      const clamped = Math.max(1, Math.min(book.pageCount, pageNum));
      setTurnDirection(clamped >= currentPage ? 1 : -1);
      setCurrentPage(clamped);
      setShowPagePicker(false);
      setIsZoomed(false);
    },
    [book, currentPage],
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
      // Swiped left
      if (isRtl) goPrev();
      else goNext();
    } else {
      // Swiped right
      if (isRtl) goNext();
      else goPrev();
    }
  };

  if (!book) return null;

  const displayPagesInVisualOrder =
    activeSpread.pages.length === 2
      ? isRtl
        ? [activeSpread.pages[1], activeSpread.pages[0]]
        : [activeSpread.pages[0], activeSpread.pages[1]]
      : activeSpread.pages;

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

  const visualSlideDir = isRtl ? -turnDirection : turnDirection;

  // Left-side button action depends on binding direction
  const leftBtnDisabled = isRtl ? !canGoNext : !canGoPrev;
  const rightBtnDisabled = isRtl ? !canGoPrev : !canGoNext;
  const handleLeftBtn = isRtl ? goNext : goPrev;
  const handleRightBtn = isRtl ? goPrev : goNext;
  const leftBtnLabel = isRtl ? '次のページ' : '前のページ';
  const rightBtnLabel = isRtl ? '前のページ' : '次のページ';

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
              onClick={() => setIsZoomed((prev) => !prev)}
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

          {/* Open Book / Single Page Spread */}
          <div
            className="w-full flex items-center justify-center"
            style={{ perspective: '1800px' }}
          >
            <AnimatePresence mode="wait" initial={false}>
              <motion.div
                key={`${book.id}-${isSpreadActive ? 'spread' : 'single'}-${activeSpreadIndex}`}
                initial={
                  prefersReducedMotion
                    ? { opacity: 1 }
                    : { opacity: 0.35, x: visualSlideDir * 24, rotateY: visualSlideDir * -4 }
                }
                animate={{ opacity: 1, x: 0, rotateY: 0 }}
                exit={
                  prefersReducedMotion
                    ? { opacity: 0 }
                    : { opacity: 0.25, x: visualSlideDir * -24, rotateY: visualSlideDir * 4 }
                }
                transition={{ duration: 0.24, ease: [0.16, 1, 0.3, 1] }}
                className={`flex items-center justify-center ${
                  displayPagesInVisualOrder.length === 2
                    ? 'shadow-[0_26px_65px_rgba(0,0,0,0.58),0_2px_8px_rgba(0,0,0,0.35)] rounded-[3px]'
                    : ''
                } ${isZoomed ? 'flex-col md:flex-row gap-2 md:gap-0' : ''}`}
              >
                {displayPagesInVisualOrder.map((pageNum, idx) => {
                  const isTwoPage = displayPagesInVisualOrder.length === 2;
                  const side: 'left' | 'right' | 'single' = isTwoPage
                    ? idx === 0
                      ? 'left'
                      : 'right'
                    : 'single';
                  return (
                    <BookPageCanvas
                      key={pageNum}
                      bookId={book.id}
                      pageNumber={pageNum}
                      pageData={pagesMap[pageNum] ?? null}
                      isLoading={
                        pagesMap[pageNum] === undefined ||
                        Boolean(loadingMap[pageNum])
                      }
                      side={side}
                      isSingleCentered={!isTwoPage}
                      isZoomed={isZoomed}
                    />
                  );
                })}
              </motion.div>
            </AnimatePresence>
          </div>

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
