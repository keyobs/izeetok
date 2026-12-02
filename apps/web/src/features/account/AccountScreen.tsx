import styles from './AccountPage.module.scss';
import { Button, ConfigProvider, Input } from 'antd';
import { Link } from 'react-router';
import type { AccountPageViewModel } from './useAccountPage.ts';

const AccountScreen = ({ user, editor, pending, notice, error, deleted, passwordChanged, emailChanged, edit, saveName, saveEmail, savePassword, deleteAccount, logout }: AccountPageViewModel) => {
  if (deleted) return (
    <section className={styles.page} data-testid="account-deleted">
      <h1>Votre compte a été supprimé.</h1>
      <p>Vos informations personnelles et vos données associées ont été supprimées.</p>
      <Link to="/login">Retour à la connexion</Link>
    </section>
  );
  if (passwordChanged) return (
    <section className={styles.page} data-testid="account-password-changed">
      <h1>Votre mot de passe a été modifié.</h1>
      <p>Vos sessions ont été fermées. Reconnectez-vous avec votre nouveau mot de passe.</p>
      <Link to="/login">Se reconnecter</Link>
    </section>
  );
  if (emailChanged) return (
    <section className={styles.page} data-testid="account-email-changed">
      <h1>Votre adresse e-mail a été modifiée.</h1>
      <p>Vos sessions ont été fermées. Reconnectez-vous avec votre nouvelle adresse e-mail.</p>
      <Link to="/login">Se reconnecter</Link>
    </section>
  );
  if (!user) return null;
  return (
    <ConfigProvider theme={{ token: {
      colorPrimary: '#3a7ecf', colorText: 'var(--text)', colorBgContainer: 'var(--surface)',
      colorBorder: 'var(--border-strong)', colorTextDisabled: 'var(--text-muted)',
      colorBgContainerDisabled: 'var(--surface-raised)', colorTextPlaceholder: 'var(--text-muted)',
      fontFamily: 'var(--sans)', fontSize: 16, controlHeight: 44, borderRadius: 6,
    } }}>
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
            <form className={styles.profileForm} onSubmit={saveName} aria-label="Modifier le nom d’utilisateur">
              <fieldset disabled={pending}>
                <label htmlFor="account-name">Nom d’utilisateur</label>
                <div className={styles.inputRow}>
                  <Input key={user.name} id="account-name" name="name" defaultValue={user.name ?? ''} disabled={pending}
                    autoComplete="nickname" maxLength={120} aria-describedby="account-name-hint" data-testid="account-name-input" />
                  <Button type="primary" htmlType="submit" disabled={pending} loading={pending} data-testid="account-save-name">Enregistrer</Button>
                </div>
                <p id="account-name-hint" className={styles.hint}>Vous pouvez laisser ce champ vide.</p>
              </fieldset>
            </form>
          </div>
          <div className={styles.setting}>
            <form className={styles.profileForm} onSubmit={saveEmail} aria-label="Modifier l’adresse e-mail">
              <fieldset disabled={pending}>
                <label htmlFor="account-email">Adresse e-mail</label>
                <Input key={user.email} id="account-email" name="email" type="email" defaultValue={user.email} autoComplete="email"
                  required maxLength={254} disabled={pending} aria-describedby="account-email-hint" data-testid="account-email" />
                <label htmlFor="account-email-password">Mot de passe pour confirmer l’e-mail</label>
                <Input.Password id="account-email-password" name="currentPassword" autoComplete="current-password"
                  required maxLength={128} disabled={pending} data-testid="account-email-password" />
                <p id="account-email-hint" className={styles.hint}>Vous devrez vous reconnecter avec votre nouvelle adresse après la modification.</p>
                <div className={styles.actions}>
                  <Button type="primary" htmlType="submit" disabled={pending} loading={pending} data-testid="account-save-email">Enregistrer l’e-mail</Button>
                </div>
              </fieldset>
            </form>
          </div>
        </section>
        <section className={styles.group} aria-labelledby="account-security-title">
          <h2 id="account-security-title">Sécurité</h2>
          <div className={styles.setting}>
            <form className={styles.passwordForm} onSubmit={savePassword} aria-label="Modifier mon mot de passe">
              <fieldset disabled={pending}>
                <h3>Modifier mon mot de passe</h3>
                <label htmlFor="account-current-password">Mot de passe actuel</label>
                <Input.Password id="account-current-password" name="currentPassword" autoComplete="current-password" disabled={pending}
                  required maxLength={128} data-testid="account-current-password" />
                <label htmlFor="account-new-password">Nouveau mot de passe</label>
                <Input.Password id="account-new-password" name="newPassword" autoComplete="new-password" disabled={pending}
                  required minLength={8} maxLength={128} aria-describedby="account-password-hint" data-testid="account-new-password" />
                <label htmlFor="account-confirm-password">Confirmer le nouveau mot de passe</label>
                <Input.Password id="account-confirm-password" name="confirmPassword" autoComplete="new-password" disabled={pending}
                  required maxLength={128} data-testid="account-confirm-password" />
                <p id="account-password-hint" className={styles.hint}>8 caractères minimum. Vous devrez vous reconnecter après la modification.</p>
                <Button type="primary" htmlType="submit" disabled={pending} loading={pending} data-testid="account-save-password">Mettre à jour le mot de passe</Button>
              </fieldset>
            </form>
          </div>
          <div className={styles.setting}>
            <div className={styles.row}>
              <div><h3>Déconnexion</h3><p>Fermez votre session sur cet appareil.</p></div>
              <Button disabled={pending} data-testid="account-logout" onClick={() => { void logout(); }}>Se déconnecter</Button>
            </div>
          </div>
        </section>
        <section className={styles.deletion} aria-labelledby="account-delete-title">
          <div className={styles.row}>
            <div><h2 id="account-delete-title">Supprimer mon compte</h2><p>Votre compte, vos grilles enregistrées et votre historique de jeu seront supprimés définitivement.</p></div>
            <Button danger disabled={pending} aria-expanded={editor === 'delete'}
              aria-controls="account-delete-form" data-testid="account-delete-button" onClick={() => edit(editor === 'delete' ? null : 'delete')}>Supprimer</Button>
          </div>
          {editor === 'delete' && <form id="account-delete-form" className={styles.form} onSubmit={deleteAccount} aria-label="Supprimer mon compte">
            <fieldset disabled={pending}>
              <p>Cette action est irréversible.</p>
              <label htmlFor="account-delete-confirm">Saisissez SUPPRIMER pour confirmer</label>
              <Input id="account-delete-confirm" name="confirmation" disabled={pending} autoComplete="off" pattern="SUPPRIMER" required data-testid="account-delete-confirm" />
              <div className={styles.actions}>
                <Button type="primary" danger htmlType="submit" disabled={pending} loading={pending} data-testid="account-delete-submit">Supprimer définitivement mon compte</Button>
                <Button disabled={pending} onClick={() => edit(null)}>Annuler</Button>
              </div>
            </fieldset>
          </form>}
        </section>
      </div>
    </ConfigProvider>
  );
};

export default AccountScreen;
