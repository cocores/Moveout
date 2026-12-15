// Stand-in for Clerk's browser script in the e2e test: "Sign in" signs in a test user at once.
(() => {
  window.__internal_ClerkUICtor = class {};
  if (window.Clerk) return; // the same file is served for Clerk's JS and UI scripts
  // Signed in as sessionStorage['fake-clerk-user'] (default "e2e"), kept across reloads like a real session.
  const name = sessionStorage.getItem('fake-clerk-user') || 'e2e';
  const listeners = new Set();
  const out = { client: { sessions: [], signedInSessions: [] }, session: null, user: null, organization: null };
  const emit = () => listeners.forEach((fn) => fn(state));
  const user = {
    id: `user_${name}`,
    unsafeMetadata: {},
    async updateMetadata({ unsafeMetadata }) {
      user.unsafeMetadata = { ...user.unsafeMetadata, ...unsafeMetadata };
      window.__clerkRole = unsafeMetadata.role;
    },
    primaryEmailAddress: { emailAddress: name === 'e2e' ? 'tester@example.test' : `${name}@example.test` },
    emailAddresses: [],
    organizationMemberships: [],
  };
  const session = {
    id: `sess_${name}`,
    status: 'active',
    user,
    lastActiveToken: { jwt: { claims: { sub: user.id } } },
    getToken: async () => `e2e-token-${name}`,
    checkAuthorization: () => true,
    factorVerificationAge: null,
  };
  const inside = { client: { sessions: [session], signedInSessions: [session] }, session, user, organization: null };
  let state = sessionStorage.getItem('fake-clerk-in') ? inside : out;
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
      sessionStorage.setItem('fake-clerk-in', '1');
      state = inside;
      emit();
    },
    async signOut() {
      sessionStorage.removeItem('fake-clerk-in');
      state = out;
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
