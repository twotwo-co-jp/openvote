import type { ReactNode } from 'react';
import {
  Dialog as UiDialog, DialogBackdrop, DialogClose, DialogContent, DialogDescription, DialogTitle,
} from '@ui-sdk/react/dialog';

interface Props {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  title: string;
  description?: string;
  children?: ReactNode;
}

/** ui-sdk の dialog を state 制御で使う（フォーカス管理・Esc・外側クリックは ui-sdk が担う） */
export default function Dialog({ open, onOpenChange, title, description, children }: Props) {
  return (
    <UiDialog open={open} onOpenChange={(next) => onOpenChange(next)}>
      <DialogBackdrop />
      <DialogContent>
        <DialogTitle>{title}</DialogTitle>
        {description && <DialogDescription>{description}</DialogDescription>}
        <div className="my-3">{children}</div>
        <DialogClose data-variant="solid">閉じる</DialogClose>
      </DialogContent>
    </UiDialog>
  );
}
