const getHostname = (url: string): string | null => {
  try {
    return new URL(url).hostname;
  } catch {
    return null;
  }
};

// E.g. example.com for agent.example.com, null for IP addresses and for example.com.
const getParentDomain = (hostname: string): string | null => {
  const parent = hostname.slice(hostname.indexOf('.') + 1);
  const isIp = /^[\d.]+$/.test(hostname) || hostname.startsWith('[');
  return !isIp && hostname.includes('.') && parent.includes('.') ? parent : null;
};

// Browsers let any website connect to a websocket, so without this check a random website could
// control the home. The web client is served from the same host (only the port is different), or
// behind a reverse proxy from another subdomain of the same domain.
const isAllowedOrigin = (origin: string | undefined, host: string | undefined): boolean => {
  const originHostname = origin ? getHostname(origin) : null;
  const hostname = host ? getHostname(`http://${host}`) : null;
  if (!originHostname || !hostname) {
    return false;
  }
  const parentDomain = getParentDomain(hostname);
  return (
    originHostname === hostname ||
    (parentDomain !== null && parentDomain === getParentDomain(originHostname))
  );
};

export default isAllowedOrigin;
