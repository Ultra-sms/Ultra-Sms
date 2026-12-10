import { motion } from 'motion/react';

export function SplashScreen({ onDone }: { onDone?: () => void }) {
  return (
    <motion.div
      data-testid="splash-screen"
      initial={{ opacity: 1 }}
      exit={{ opacity: 0, transition: { duration: 0.35 } }}
      className="fixed inset-0 z-50 flex flex-col items-center justify-center overflow-hidden bg-gradient-to-br from-[#160b2e] via-[#2b1055] to-[#0f172a] text-white px-6"
    >
      {/* Animated colorful ambient glows */}
      <motion.div
        aria-hidden="true"
        animate={{ scale: [1, 1.15, 1], opacity: [0.45, 0.7, 0.45] }}
        transition={{ duration: 2.2, repeat: Infinity, ease: 'easeInOut' }}
        className="absolute w-72 h-72 rounded-full bg-fuchsia-600/35 blur-3xl -top-12 -left-12 pointer-events-none"
      />
      <motion.div
        aria-hidden="true"
        animate={{ scale: [1.1, 0.95, 1.1], opacity: [0.4, 0.65, 0.4] }}
        transition={{ duration: 2.4, repeat: Infinity, ease: 'easeInOut' }}
        className="absolute w-72 h-72 rounded-full bg-violet-500/35 blur-3xl -bottom-12 -right-12 pointer-events-none"
      />

      <div className="relative flex flex-col items-center text-center max-w-xs w-full">
        {/* Glowing Logo Ring */}
        <motion.div
          initial={{ scale: 0.72, opacity: 0 }}
          animate={{ scale: 1, opacity: 1 }}
          transition={{ type: 'spring', stiffness: 260, damping: 20 }}
          className="relative p-1.5 rounded-full bg-gradient-to-tr from-fuchsia-500 via-violet-500 to-cyan-400 shadow-2xl shadow-violet-600/45"
        >
          <motion.img
            src="/assets/aistudio/file_0000000026e0821198239dc474573548_c89c4bba.png"
            alt="ULTRA SMS HUB Logo"
            referrerPolicy="no-referrer"
            animate={{ y: [0, -4, 0] }}
            transition={{ duration: 1.8, repeat: Infinity, ease: 'easeInOut' }}
            className="w-32 h-32 sm:w-36 sm:h-36 rounded-full object-cover bg-[#0e071c]"
          />
        </motion.div>

        {/* Brand Title */}
        <motion.h1
          initial={{ opacity: 0, y: 12 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.15, duration: 0.3 }}
          className="mt-6 font-display font-extrabold text-2xl sm:text-3xl tracking-[0.14em] uppercase bg-gradient-to-r from-white via-fuchsia-200 to-cyan-200 bg-clip-text text-transparent drop-shadow-[0_2px_12px_rgba(192,132,252,0.45)]"
        >
          ULTRA SMS HUB
        </motion.h1>

        {/* Sleek fast progress indicator */}
        <div className="mt-5 w-44 h-1.5 rounded-full bg-white/15 overflow-hidden">
          <motion.div
            initial={{ x: '-100%' }}
            animate={{ x: '0%' }}
            transition={{ duration: 1.65, ease: 'easeInOut' }}
            onAnimationComplete={() => onDone?.()}
            className="h-full w-full rounded-full bg-gradient-to-r from-fuchsia-400 via-violet-400 to-cyan-400"
          />
        </div>
      </div>
    </motion.div>
  );
}
