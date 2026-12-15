// Stand-in for Clerk's browser script in the e2e test: "Sign in" signs in a fixed test user at once.
(() => {
  window.__internal_ClerkUICtor = class {};
  if (window.Clerk) return; // the same file is served for Clerk's JS and UI scripts
  const listeners = new Set();
  let state = { client: { sessions: [], signedInSessions: [] }, session: null, user: null, organization: null };
  const emit = () => listeners.forEach((fn) => fn(state));
  const user = {
    id: 'user_e2e',
    unsafeMetadata: {},
    async updateMetadata({ unsafeMetadata }) {
      user.unsafeMetadata = { ...user.unsafeMetadata, ...unsafeMetadata };
      window.__clerkRole = unsafeMetadata.role;
    },     primaryEmailAddress: { emailAddress: 'tester@example.test' },
    emailAddresses: [],
    organizationMemberships: [],
  };
  const session = { id: 'sess_e2e', status: 'active', user, lastActiveToken: { jwt: { claims: { sub: 'user_e2e' } } }, getToken: async () => 'e2e-session-token', checkAuthorization: () => true, factorVerificationAge: null };
  window.Clerk = {
    loaded: false,
    status: 'loading',
    version: '6.0.0-e2e',
    async load() {
      this.loaded = true;
      this.status = 'ready';
      emit();
    },
    get __internal_lastEmittedResources() {
      return state;
    },
    addListener(fn, opts) {
      listeners.add(fn);
      if (!opts?.skipInitialEmit) fn(state);
      return () => listeners.delete(fn);
    },
    on(event, fn, opts) {
      if (event === 'status' && opts?.notify) fn(this.status);
    },
    off() {},
    get client() { return state.client; },
    get session() { return state.session; },
    get user() { return state.user; },
    get organization() { return null; },
    get isSignedIn() { return !!state.session; },
    openSignIn() {
      state = { client: { sessions: [session], signedInSessions: [session] }, session, user, organization: null };
      emit();
    },
    async signOut() {
      state = { client: { sessions: [], signedInSessions: [] }, session: null, user: null, organization: null };
      emit();
    },
    openUserProfile() {},
    // The embedded <SignIn/> form: one button that signs the test user in.
    mountSignIn(node) {
      const b = document.createElement('button');
      b.textContent = 'Fake Clerk sign in';
      b.onclick = () => this.openSignIn();
      node.replaceChildren(b);
    },
    unmountSignIn(node) {
      node.replaceChildren();
    },
  };
})();
