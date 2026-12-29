// @vitest-environment jsdom
import { AuthClient } from '@supabase/auth-js';
import { afterEach, describe, expect, it } from 'vitest';
import { supabaseSession } from '#src/data/supabase-auth.ts';
import { supabaseConfig } from '#src/data/supabase-config.ts';

/**
 * La connexion sur l'API locale (`pnpm db:start`, démonstration chargée).
 * Discord n'y est pas joignable : un compte par adresse e-mail tient lieu de
 * session, et on vérifie la lecture du rôle avec les droits de l'utilisateur.
 */
const { api, key } = supabaseConfig();

afterEach(() => {
  localStorage.clear();
});

describe('la connexion par Supabase Auth', () => {
  it('dit que la connexion a échoué quand Discord l’a refusée', async () => {
    window.history.replaceState(null, '', '/login?error=access_denied');

    await expect(supabaseSession().auth.currentUser()).rejects.toThrow('access_denied');
    window.history.replaceState(null, '', '/');
  });

  it('ne trouve personne de connecté sur un navigateur neuf', async () => {
    expect(await supabaseSession().auth.currentUser()).toBeNull();
  });

  it('lit le rôle enregistré de l’utilisateur connecté : aucun, pour un nouveau compte', async () => {
    const client = new AuthClient({
      url: `${api}/auth/v1`,
      headers: { apikey: key },
      storageKey: 'arrakis_auth',
      persistSession: true,
      autoRefreshToken: false,
    });
    const { data, error } = await client.signUp({
      email: `site-${crypto.randomUUID()}@connexion.essai.local`,
      password: 'mot-de-passe-d-essai',
    });
    expect(error).toBeNull();

    const { auth, admin } = supabaseSession();
    expect(await auth.currentUser()).toEqual({
      accountId: data.user?.id,
      name: '',
      role: null,
      adminExpired: false,
    });
    // Aucun admin n'a lié de carte à ce compte (ADR 0053).
    expect(await auth.myCard()).toBeNull();
    // Sans carte, il n'a rien à personnaliser, et le serveur le refuse (ADR 0055).
    await expect(auth.myCustomization()).rejects.toThrow('Aucune carte');
    await expect(auth.customizeCard({ title: null })).rejects.toMatchObject({
      reason: 'forbidden',
    });
    // Ni membre ni carte : il n'a pas de photo à montrer ou à retirer (ADR 0075).
    await expect(auth.changePhoto(false)).rejects.toMatchObject({ reason: 'forbidden' });
    // Il n'est inscrit nulle part, et ne lit que son inscription (ADR 0054).
    expect(await auth.myRegistration(crypto.randomUUID())).toBeNull();
    // La base refuse la liste de l'espace admin à qui n'est pas admin (ADR 0031).
    await expect(admin.editions()).rejects.toMatchObject({ code: '42501' });
    await expect(admin.draftMatches(crypto.randomUUID())).rejects.toMatchObject({
      code: '42501',
    });
    await expect(admin.editionMatches(crypto.randomUUID())).rejects.toMatchObject({
      code: '42501',
    });
    await expect(admin.registrations(crypto.randomUUID())).rejects.toMatchObject({
      code: '42501',
    });
    await expect(admin.lastEditionChange(crypto.randomUUID())).rejects.toMatchObject({
      code: '42501',
    });
    // L'aperçu et la publication passent par les Edge Functions, qui refusent aussi.
    await expect(admin.publicationPreview(crypto.randomUUID())).rejects.toMatchObject({
      reason: 'forbidden',
    });
    await expect(admin.publishEdition(crypto.randomUUID(), 1, null)).rejects.toMatchObject({
      reason: 'forbidden',
    });
    await expect(
      admin.deleteMatch(crypto.randomUUID(), 1, crypto.randomUUID()),
    ).rejects.toMatchObject({ reason: 'forbidden' });
    await expect(admin.changeEventMvp(crypto.randomUUID(), 1, null)).rejects.toMatchObject({
      reason: 'forbidden',
    });
    await expect(admin.simulateRules('e1_e2')).rejects.toMatchObject({ reason: 'forbidden' });
    await expect(
      admin.publishPatchNote('e1_e2', {
        title: 'Titre',
        reason: 'Raison',
        changeBefore: 'Avant',
        changeAfter: 'Après',
      }),
    ).rejects.toMatchObject({ reason: 'forbidden' });
    // Les chaînes suivies sont publiques, mais seul un admin les change.
    expect(await admin.followedChannels()).toEqual([]);
    await expect(admin.followChannel('arrakis_esport')).rejects.toMatchObject({
      reason: 'forbidden',
    });
    // Un joueur archivé reste dans la liste : il peut être le MVP d'une édition qu'il a jouée.
    expect((await admin.editionForm(null)).players.map((p) => p.nickname)).toContain('Épave');
    // La formule en vigueur est publique : la démo garde celle de la v1.
    expect(await admin.latestRules()).toEqual({ rules: 'v1', formulaNumber: 0 });
  });
});
