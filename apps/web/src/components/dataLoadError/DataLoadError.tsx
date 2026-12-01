import styles from './DataLoadError.module.scss';

interface DataLoadErrorProps {
  onRetry: () => void;
  message?: string;
}

const DataLoadError = ({ onRetry, message = "Impossible de charger l'historique des tirages." }: DataLoadErrorProps) => (
  <div className={styles.error} data-testid="data-load-error">
    <p className={styles.message}>{message}</p>
    <button type="button" onClick={onRetry} data-testid="data-load-error-retry-button">
      Réessayer
    </button>
  </div>
);

export default DataLoadError;
