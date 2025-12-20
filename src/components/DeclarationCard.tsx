import { Link } from "react-router-dom";
import { StatusBadge } from "./StatusBadge";
import type { DeclarationDto } from "../api/declarations";

interface DeclarationCardProps {
  declaration: DeclarationDto;
  onDelete?: (id: string) => void;
}

export function DeclarationCard({ declaration, onDelete }: DeclarationCardProps) {
  const canEdit = declaration.status !== "Completed" && declaration.status !== "Submitted";



  return (
    <div className="declaration-card">
      <div className="declaration-card-header">
        <Link to={`/declarations/${declaration.id}`} className="declaration-card-title">
          {declaration.countryCode} {declaration.taxYear}
        </Link>
        <StatusBadge status={declaration.status} />
      </div>

      <div className="declaration-card-body">
        <div className="declaration-card-info">
          <div className="declaration-card-meta">
            <span className="declaration-card-label">Створено:</span>
            <span>{new Date(declaration.createdAtUtc).toLocaleDateString("uk-UA")}</span>
          </div>
          <div className="declaration-card-id">
            <span className="declaration-card-label">ID:</span>
            <code>{declaration.id.substring(0, 8)}...</code>
          </div>
        </div>
      </div>

      <div className="declaration-card-actions">
        <Link
          to={`/declarations/${declaration.id}`}
          className="btn btn-sm btn-primary"
        >
          Відкрити
        </Link>
        {canEdit && (
          <Link
            to={`/declarations/${declaration.id}?edit=true`}
            className="btn btn-sm"
          >
            Редагувати
          </Link>
        )}
        {onDelete && canEdit && (
          <button
            className="btn btn-sm btn-danger"
            onClick={() => onDelete(declaration.id)}
          >
            Видалити
          </button>
        )}
      </div>
    </div>
  );
}

