import styles from './AccountPage.module.scss';
import { Link } from 'react-router';
import type { AccountPageViewModel } from './useAccountPage.ts';

const AccountScreen = ({ user, editor, pending, notice, error, deleted, edit, saveName, deleteAccount, logout }: AccountPageViewModel) => {
  if (deleted) return (
    <section className={styles.page} data-testid="account-deleted">
      <h1>Votre compte a été supprimé.</h1>
      <p>Vos informations personnelles et vos données associées ont été supprimées.</p>
      <Link to="/login">Retour à la connexion</Link>
    </section>
  );
  if (!user) return null;
  return (
    <div className={styles.page} data-testid="account-page">
      <header className={styles.heading}>
        <span className={styles.eyebrow}>ESPACE PERSONNEL</span>
        <h1>Mon compte.</h1>
        <p>Vos informations et vos préférences d’accès.</p>
      </header>
      {notice && <p className={styles.notice} role="status">{notice}</p>}
      {error && <p className={styles.error} role="alert">{error}</p>}
      <section className={styles.group} aria-labelledby="account-profile-title">
        <h2 id="account-profile-title">Informations personnelles</h2>
        <div className={styles.setting}>
          <div className={styles.row}>
            <div><h3>Nom d’utilisateur <span className={styles.optional}>facultatif</span></h3><p data-testid="account-name">{user.name || 'Non renseigné'}</p></div>
            <button type="button" className={styles.secondary} disabled={pending} aria-expanded={editor === 'name'}
              aria-controls="account-edit-name" data-testid="account-edit-name-button" onClick={() => edit(editor === 'name' ? null : 'name')}>Modifier</button>
          </div>
          {editor === 'name' && <form id="account-edit-name" className={styles.form} onSubmit={saveName} aria-label="Modifier le nom d’utilisateur">
            <fieldset disabled={pending}>
              <label htmlFor="account-name">Nom d’utilisateur</label>
              <input id="account-name" name="name" defaultValue={user.name ?? ''} autoComplete="nickname" maxLength={120} aria-describedby="account-name-hint" data-testid="account-name-input" />
              <p id="account-name-hint" className={styles.hint}>Vous pouvez laisser ce champ vide.</p>
              <div className={styles.actions}>
                <button type="submit" aria-busy={pending} data-testid="account-save-name">{pending ? 'Enregistrement…' : 'Enregistrer'}</button>
                <button type="button" className={styles.quiet} onClick={() => edit(null)}>Annuler</button>
              </div>
            </fieldset>
          </form>}
        </div>
        <div className={styles.setting}>
          <div className={styles.row}>
            <div><h3>Adresse e-mail</h3><p data-testid="account-email">{user.email}</p>
              <p className={styles.hint}>Le changement d’adresse e-mail sera disponible prochainement.</p></div>
          </div>
        </div>
      </section>
      <section className={styles.group} aria-labelledby="account-security-title">
        <h2 id="account-security-title">Sécurité</h2>
        <div className={styles.setting}>
          <div className={styles.row}>
            <div><h3>Modifier mon mot de passe</h3><p>Le changement de mot de passe sera disponible prochainement.</p></div>
          </div>
        </div>
        <div className={styles.setting}>
          <div className={styles.row}>
            <div><h3>Déconnexion</h3><p>Fermez votre session sur cet appareil.</p></div>
            <button type="button" className={styles.secondary} disabled={pending} data-testid="account-logout" onClick={() => { void logout(); }}>Se déconnecter</button>
          </div>
        </div>
      </section>
      <section className={styles.deletion} aria-labelledby="account-delete-title">
        <div className={styles.row}>
          <div><h2 id="account-delete-title">Supprimer mon compte</h2><p>Votre compte, vos grilles enregistrées et votre historique de jeu seront supprimés définitivement.</p></div>
          <button type="button" className={styles.danger} disabled={pending} aria-expanded={editor === 'delete'}
            aria-controls="account-delete-form" data-testid="account-delete-button" onClick={() => edit(editor === 'delete' ? null : 'delete')}>Supprimer</button>
        </div>
        {editor === 'delete' && <form id="account-delete-form" className={styles.form} onSubmit={deleteAccount} aria-label="Supprimer mon compte">
          <fieldset disabled={pending}>
            <p>Cette action est irréversible.</p>
            <label htmlFor="account-delete-confirm">Saisissez SUPPRIMER pour confirmer</label>
            <input id="account-delete-confirm" name="confirmation" autoComplete="off" pattern="SUPPRIMER" required data-testid="account-delete-confirm" />
            <div className={styles.actions}>
              <button type="submit" className={styles.dangerFill} aria-busy={pending} data-testid="account-delete-submit">{pending ? 'Suppression…' : 'Supprimer définitivement mon compte'}</button>
              <button type="button" className={styles.quiet} onClick={() => edit(null)}>Annuler</button>
            </div>
          </fieldset>
        </form>}
      </section>
    </div>
  );
};

export default AccountScreen;
