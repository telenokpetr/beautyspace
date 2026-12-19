const domain = 'xn----7sbbavac4bevfuncq0u.xn--p1ai';
const hosts = { home: 'xn--80ae6acdbhbidhe', showcase: 'xn--80adsazqn', event: 'xn--e1aganlgfct3kc', admin: 'xn--e1ang' };
const paths = { home: '/', showcase: '/showcase', event: '/event', admin: '/admin' };
export function siteUrl(section: keyof typeof hosts, suffix = '') {
  return process.env.NODE_ENV === 'production' ? `https://${hosts[section]}.${domain}${section === 'admin' ? '/admin' : '/'}${suffix}` : paths[section] + suffix;
}
