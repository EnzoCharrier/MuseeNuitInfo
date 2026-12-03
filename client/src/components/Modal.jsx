import { useEffect } from "react";

export default function Modal({ titre, onClose, children }) {
  useEffect(() => {
    const surEchap = (e) => {
      if (e.key === "Escape") onClose();
    };
    document.addEventListener("keydown", surEchap);
    document.body.style.overflow = "hidden"; // bloque le scroll derrière
    return () => {
      document.removeEventListener("keydown", surEchap);
      document.body.style.overflow = "";
    };
  }, [onClose]);

  return (
    <div className="modal-fond" onClick={onClose}>
      <div
        className="modal"
        role="dialog"
        aria-modal="true"
        aria-labelledby="modal-titre"
        onClick={(e) => e.stopPropagation()}
      >
        <button className="modal__fermer" type="button" onClick={onClose} aria-label="Fermer">
          ×
        </button>
        <h2 id="modal-titre">{titre}</h2>
        {children}
      </div>
    </div>
  );
}