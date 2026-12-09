import { AnimatePresence, motion } from 'framer-motion';

interface LoadingScreenProps {
  visible: boolean;
  title: string;
}

export function LoadingScreen({ visible, title }: LoadingScreenProps) {
  return (
    <AnimatePresence>
      {visible && (
        <motion.div
          className="loading-screen"
          initial={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.7, ease: [0.22, 1, 0.36, 1] }}
          role="status"
          aria-live="polite"
        >
          <div className="loading-screen__inner">
            <span className="loading-screen__ring" aria-hidden="true" />
            <span className="loading-screen__title">{title}</span>
          </div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
