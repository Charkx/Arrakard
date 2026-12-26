import { Link } from 'react-router-dom';

/** La page d'un lien qui ne mène à rien (supprimé, archivé, mal formé), et d'où repartir. */
export function NotFound({
  title,
  message,
  back,
  to = '/leaderboard',
}: {
  readonly title: string;
  readonly message: string;
  readonly back: string;
  readonly to?: string;
}) {
  return (
    <div className="empty-state">
      <h1 className="page-title">{title}</h1>
      <p>{message}</p>
      <Link to={to} className="back-link">
        {back}
      </Link>
    </div>
  );
}
