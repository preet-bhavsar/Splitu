export function getPublicAppUrl(): string {
  const configured = (import.meta.env.VITE_APP_URL as string | undefined)?.trim();
  if (configured && /^https?:\/\//i.test(configured)) {
    return configured.replace(/\/+$/, '');
  }
  return window.location.origin.replace(/\/+$/, '');
}

export function buildInviteUrl(token: string): string {
  return `${getPublicAppUrl()}/invite/${encodeURIComponent(token)}`;
}

export async function copyToClipboard(text: string): Promise<boolean> {
  try {
    if (navigator.clipboard && window.isSecureContext) {
      await navigator.clipboard.writeText(text);
      return true;
    }
  } catch {
    // Fallback below
  }
  try {
    const textarea = document.createElement('textarea');
    textarea.value = text;
    textarea.setAttribute('readonly', '');
    textarea.style.position = 'fixed';
    textarea.style.opacity = '0';
    textarea.style.left = '-9999px';
    document.body.appendChild(textarea);
    textarea.select();
    const ok = document.execCommand('copy');
    document.body.removeChild(textarea);
    return ok;
  } catch {
    return false;
  }
}

export function buildWhatsAppShareUrl(groupName: string, inviteUrl: string): string {
  const msg = `Join "${groupName}" on Paymigo to track and split our shared expenses easily!\n\nAccept invite: ${inviteUrl}`;
  return `https://wa.me/?text=${encodeURIComponent(msg)}`;
}

export function buildEmailShareUrl(groupName: string, inviteUrl: string): string {
  const subject = `Join "${groupName}" on Paymigo`;
  const body = `Hi!\n\nI invited you to join our shared expense group "${groupName}" on Paymigo.\n\nClick the link below to join:\n${inviteUrl}\n\n— Split smart. Pay together.`;
  return `mailto:?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(body)}`;
}

export async function shareNativeOrCopy(groupName: string, inviteUrl: string): Promise<'shared' | 'copied' | 'failed'> {
  if (typeof navigator !== 'undefined' && typeof navigator.share === 'function') {
    try {
      await navigator.share({
        title: `Join "${groupName}" on Paymigo`,
        text: `Join our shared expense group "${groupName}" on Paymigo!`,
        url: inviteUrl,
      });
      return 'shared';
    } catch (err) {
      // User dismissed share sheet — do not treat as hard error
      if (err instanceof Error && err.name === 'AbortError') return 'shared';
    }
  }
  const copied = await copyToClipboard(inviteUrl);
  return copied ? 'copied' : 'failed';
}

