/**
 * Local-only middleware
 * ---------------------
 * If LOCAL_ONLY=true, block requests that aren't from private LAN ranges.
 *
 * Why:
 * - Keeps the app from being reachable publicly if someone misconfigures the router.
 * - Adds a "seatbelt" for internal-only apps.
 *
 * Note:
 * - If you later use a reverse proxy, you may need to trust proxy headers carefully.
 */

function isPrivateIp(ip) {
  // Handle IPv6 mapped IPv4 addresses like ::ffff:192.168.1.10
  const cleaned = ip.replace("::ffff:", "");

  return (
    cleaned.startsWith("10.") ||
    cleaned.startsWith("192.168.") ||
    cleaned.startsWith("172.16.") ||
    cleaned.startsWith("172.17.") ||
    cleaned.startsWith("172.18.") ||
    cleaned.startsWith("172.19.") ||
    cleaned.startsWith("172.2") || // covers 172.20-172.29
    cleaned.startsWith("172.3") || // covers 172.30-172.31
    cleaned === "127.0.0.1" ||
    cleaned === "::1"
  );
}

module.exports = function localOnly(req, res, next) {
  const enabled = String(process.env.LOCAL_ONLY || "true").toLowerCase() === "true";
  if (!enabled) return next();

  const ip = req.socket.remoteAddress || "";
  if (!isPrivateIp(ip)) {
    return res.status(403).send("Forbidden: BlueRyno Books is local-office only.");
  }
  next();
};
