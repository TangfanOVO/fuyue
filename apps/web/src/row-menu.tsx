import { DotsThree, X } from "@phosphor-icons/react";
import { useRef, type ReactNode } from "react";

export function RowMenu({ title, label, children }: { title: string; label: string; children: ReactNode }) {
  const dialog = useRef<HTMLDialogElement>(null);
  return <>
    <button type="button" aria-label={label} className="row-more" aria-haspopup="dialog" onClick={() => dialog.current?.showModal()}><DotsThree weight="bold"/></button>
    <dialog ref={dialog} className="row-options" aria-label={label} onClick={event => {
      if (event.target === event.currentTarget || (event.target as Element).closest("button")) dialog.current?.close();
    }}>
      <div><strong>{title}</strong><button type="button" aria-label="关闭菜单"><X/></button></div>
      {children}
    </dialog>
  </>;
}
