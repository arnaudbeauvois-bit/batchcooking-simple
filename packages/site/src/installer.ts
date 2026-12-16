// Installer l'appli sur l'écran d'accueil : l'invite du navigateur (Android, Chrome et Edge sur ordinateur),
// ou la consigne pour iPhone et iPad, où Safari n'a pas d'invite.

import { useEffect, useState } from 'preact/hooks';

interface InviteInstallation extends Event {
  prompt(): Promise<void>;
  userChoice: Promise<{ outcome: 'accepted' | 'dismissed' }>;
}

let invite: InviteInstallation | null = null;
const abonnes = new Set<() => void>();
const prevenir = () => abonnes.forEach((f) => f());

// L'invite arrive tôt, parfois avant le premier affichage : on la garde pour le bouton du sommaire.
addEventListener('beforeinstallprompt', (e) => {
  e.preventDefault();
  invite = e as InviteInstallation;
  prevenir();
});
addEventListener('appinstalled', () => {
  invite = null;
  prevenir();
});

const dejaInstallee = () =>
  matchMedia('(display-mode: standalone)').matches || (navigator as { standalone?: boolean }).standalone === true;

/** iPhone, iPad (même déguisé en Mac) : on passe par le bouton Partager. */
const appareilApple = () =>
  /iP(hone|ad|od)/.test(navigator.userAgent) || (/Macintosh/.test(navigator.userAgent) && navigator.maxTouchPoints > 1);

export type Installation = 'invite' | 'apple' | null;

export function useInstallation(): { mode: Installation; installer: () => Promise<void> } {
  const [, rafraichir] = useState(0);
  useEffect(() => {
    const f = () => rafraichir((n) => n + 1);
    abonnes.add(f);
    return () => { abonnes.delete(f); };
  }, []);
  const mode: Installation = dejaInstallee() ? null : invite ? 'invite' : appareilApple() ? 'apple' : null;
  return {
    mode,
    installer: async () => {
      if (!invite) return;
      await invite.prompt();
      await invite.userChoice;
      invite = null;
      prevenir();
    },
  };
}
