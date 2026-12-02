import googleIcon from './icons/google.svg';
import appleIcon from './icons/apple.svg';
import microsoftIcon from './icons/microsoft.svg';
import styles from './IdentityProviders.module.scss';

type Provider = 'google' | 'apple' | 'microsoft';
interface AvailableProvider { provider: Provider; href: string }

const identities = {
  google: { label: 'Google', icon: googleIcon, monochrome: true },
  apple: { label: 'Apple', icon: appleIcon, monochrome: true },
  microsoft: { label: 'Microsoft', icon: microsoftIcon, monochrome: false },
};

// No providers are available until backend OAuth routes are configured.
const IdentityProviders = ({ available = [] }: { available?: AvailableProvider[] }) => {
  if (!available.length) return null;
  return (
    <div>
      <div className={styles.separator}><span>ou</span></div>
      <div className={styles.links} role="group" aria-label="Autres modes de connexion">
        {available.map(({ provider, href }) => {
          const { label, icon, monochrome } = identities[provider];
          return <a key={provider} href={href} aria-label={`Continuer avec ${label}`}>
            <img src={icon} alt="" aria-hidden="true" className={monochrome ? styles.monochrome : undefined} width="18" height="18" />
            {label}
          </a>;
        })}
      </div>
    </div>
  );
};

export default IdentityProviders;
