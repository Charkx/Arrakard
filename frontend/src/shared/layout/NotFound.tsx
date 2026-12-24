import { Link } from 'react-router-dom';

/** La page d'un lien qui ne mène à rien (supprimé, archivé, mal formé), avec un retour au classement. */
export function NotFound({
  title,
  message,
  back,
}: {
  readonly title: string;
  readonly message: string;
  readonly back: string;
}) {
  return (
    <div className="empty-state">
      <h1 className="page-title">{title}</h1>
      <p>{message}</p>
      <Link to="/leaderboard" className="back-link">
        {back}
      </Link>
    </div>
  );
}
