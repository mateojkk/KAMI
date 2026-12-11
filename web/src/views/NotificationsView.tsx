import { formatDurationSeconds } from "../lib/format";
import type { PayholdNotification } from "../lib/agent";

interface NotificationsViewProps {
  notifications: PayholdNotification[];
  height: number | null;
  onOpen: (compId: number) => void;
}

export function NotificationsView({ notifications, height, onOpen }: NotificationsViewProps) {
  return (
    <section className="section section--narrow">
      <div className="panel notif-page">
        {notifications.length === 0 ? (
          <div className="empty">
            <h3>No notifications.</h3>
            <p>Entries, results and prizes for your bounties and entries show up here.</p>
          </div>
        ) : (
          notifications.map((n) => {
            const ago =
              height !== null && n.at > 0 && height > n.at
                ? ` · ${formatDurationSeconds((height - n.at) * 4)} ago`
                : "";
            return (
              <button key={n.id} type="button" className="notif__item notif-page__item" onClick={() => onOpen(n.compId)}>
                {n.text}
                {ago}
              </button>
            );
          })
        )}
      </div>
    </section>
  );
}
