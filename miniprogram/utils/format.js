function pad(value) {
  return value < 10 ? `0${value}` : String(value);
}

function relativeTime(timestamp) {
  if (!timestamp) return "";
  const date = new Date(timestamp);
  const now = new Date();
  const diff = Math.max(0, now.getTime() - date.getTime());
  if (diff < 60 * 1000) return "刚刚";
  if (diff < 60 * 60 * 1000) return `${Math.floor(diff / 60000)} 分钟前`;
  const startOfToday = new Date(now.getFullYear(), now.getMonth(), now.getDate()).getTime();
  if (date.getTime() >= startOfToday) {
    return `今天 ${pad(date.getHours())}:${pad(date.getMinutes())}`;
  }
  if (date.getTime() >= startOfToday - 86400000) {
    return `昨天 ${pad(date.getHours())}:${pad(date.getMinutes())}`;
  }
  return `${date.getMonth() + 1}月${date.getDate()}日`;
}

module.exports = { relativeTime };
