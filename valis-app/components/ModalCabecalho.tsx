import type { ReactNode } from "react";
import { HiOutlineArrowRightOnRectangle } from "react-icons/hi2";
import s from "@/styles/shared.module.css";

/**
 * Cabeçalho do modal: título à esquerda; à direita as ações (children) e o botão "Sair".
 * Fica fixo no topo ao rolar. Um botão de salvar aqui fica fora do <form>: use
 * type="submit" com form="<id do form>".
 */
export default function ModalCabecalho({
  titulo,
  onFechar,
  children,
}: {
  titulo: ReactNode;
  onFechar: () => void;
  children?: ReactNode;
}) {
  return (
    <div className={s.modalHeader}>
      <h2 className={s.modalTitle}>{titulo}</h2>
      <div className={s.modalHeaderActions}>
        {children}
        <button type="button" className={s.btnDangerSolid} onClick={onFechar}>
          <HiOutlineArrowRightOnRectangle />
          Sair
        </button>
      </div>
    </div>
  );
}
