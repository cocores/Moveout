// Stand-in for Clerk's browser script in the e2e test: "Sign in" signs in a test user at once.
(() => {
  window.__internal_ClerkUICtor = class {};
  if (window.Clerk) return; // the same file is served for Clerk's JS and UI scripts
  // Signed in as sessionStorage['fake-clerk-user'] (default "tester"), kept across reloads like a real session.
  // The custom form signs in "<name>@example.test" with the password "pw"; new accounts verify with 424242.
  let name = sessionStorage.getItem('fake-clerk-user') || 'tester';
  const listeners = new Set();
  const out = { client: { sessions: [], signedInSessions: [] }, session: null, user: null, organization: null };
  // (signIn/signUp are added to out.client below, once defined.)
  const emit = () => listeners.forEach((fn) => fn(state));
  const user = {
    get id() {
      return `user_${name}`;
    },
    unsafeMetadata: {},
    async updateMetadata({ unsafeMetadata }) {
      user.unsafeMetadata = { ...user.unsafeMetadata, ...unsafeMetadata };
      window.__clerkRole = unsafeMetadata.role;
    },
    get primaryEmailAddress() {
      return { emailAddress: `${name}@example.test` };
    },
    emailAddresses: [],
    organizationMemberships: [],
  };
  const session = {
    id: `sess_${name}`,
    status: 'active',
    user,
    get lastActiveToken() {
      return { jwt: { claims: { sub: user.id } } };
    },
    getToken: async () => `e2e-token-${name}`,
    checkAuthorization: () => true,
    factorVerificationAge: null,
  };
  const fail = (code, longMessage) => Object.assign(new Error(longMessage), { errors: [{ code, longMessage }] });
  const nameOf = (email) => email.split('@')[0];
  const known = () => JSON.parse(sessionStorage.getItem('fake-clerk-accounts') || '["tester","alice","bob"]');
  const signIn = {
    status: null,
    async create({ identifier }) {
      if (!known().includes(nameOf(identifier))) throw fail('form_identifier_not_found', 'Couldn’t find your account.');
      this.identifier = identifier;
      return Object.assign(this, { status: 'needs_first_factor', supportedFirstFactors: [{ strategy: 'password' }] });
    },
    async attemptFirstFactor({ password }) {
      if (password !== 'pw') throw fail('form_password_incorrect', 'Password is incorrect. Try again.');
      name = nameOf(this.identifier);
      return Object.assign(this, { status: 'complete', createdSessionId: 'sess' });
    },
    async authenticateWithRedirect() {},
  };
  const signUp = {
    status: null,
    async create({ emailAddress }) {
      this.emailAddress = emailAddress;
      return Object.assign(this, { status: 'missing_requirements', missingFields: ['password'], unverifiedFields: ['email_address'] });
    },
    async update() {
      return Object.assign(this, { missingFields: [] });
    },
    async prepareEmailAddressVerification() {
      return this;
    },
    async attemptEmailAddressVerification({ code }) {
      if (code !== '424242') throw fail('form_code_incorrect', 'Incorrect code');
      name = nameOf(this.emailAddress);
      sessionStorage.setItem('fake-clerk-accounts', JSON.stringify([...known(), name]));
      return Object.assign(this, { status: 'complete', createdSessionId: 'sess' });
    },
  };
  const inside = { client: { sessions: [session], signedInSessions: [session], signIn, signUp }, session, user, organization: null };
  Object.assign(out.client, { signIn, signUp });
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
    async setActive() {
      this.openSignIn();
    },
    openSignIn() {
      sessionStorage.setItem('fake-clerk-in', '1');
      sessionStorage.setItem('fake-clerk-user', name);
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
