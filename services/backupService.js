const fs = require("fs");
const path = require("path");

const backupDir = path.resolve("./data/backups");
const lastBackupFile = path.resolve("./data/last_backup.txt");

function todayStamp() {
  const now = new Date();
  return [
    now.getFullYear(),
    String(now.getMonth() + 1).padStart(2, "0"),
    String(now.getDate()).padStart(2, "0")
  ].join("-");
}

function timestamp() {
  const now = new Date();
  return [
    now.getFullYear(),
    String(now.getMonth() + 1).padStart(2, "0"),
    String(now.getDate()).padStart(2, "0")
  ].join("-") + "_" + [
    String(now.getHours()).padStart(2, "0"),
    String(now.getMinutes()).padStart(2, "0"),
    String(now.getSeconds()).padStart(2, "0")
  ].join("-");
}

function getLastBackupDate() {
  if (!fs.existsSync(lastBackupFile)) return null;
  return fs.readFileSync(lastBackupFile, "utf8").trim() || null;
}

async function createBackup(storagePath, { dailyOnly = false } = {}) {
  if (!storagePath) throw new Error("Missing DB storage path");

  if (!fs.existsSync(backupDir)) {
    fs.mkdirSync(backupDir, { recursive: true });
  }

  const today = todayStamp();
  if (dailyOnly) {
    const last = getLastBackupDate();
    if (last === today) {
      return { skipped: true, reason: "already_backed_up_today" };
    }
  }

  const fileName = `bluaryno-${timestamp()}.sqlite`;
  const dest = path.join(backupDir, fileName);
  await fs.promises.copyFile(storagePath, dest);

  fs.writeFileSync(lastBackupFile, today, "utf8");

  return { skipped: false, fileName };
}

module.exports = { createBackup };
