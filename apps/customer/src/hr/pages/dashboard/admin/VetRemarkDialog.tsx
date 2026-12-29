import { useRoleTitle } from "../../../hooks/useRoleTitle";
import { Button } from "@stechad/ui/button";
import {
  Dialog,
  DialogClose,
  DialogContent,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@stechad/ui/dialog";
import { Label } from "@stechad/ui/label";
import { Textarea } from "@stechad/ui/textarea";
import { CheckCircle } from "lucide-react";
import React from "react";
import type { ReviewTalent } from "../../../../types/dashboard";
import VettingNotes from "./VettingNotes";

type VetRemarkDialogProps = {
  talent: ReviewTalent;
  selectedTalent: ReviewTalent | null;
  setSelectedTalent: (talent: ReviewTalent) => void;
  remark: string;
  onRemarkChange: (remark: string) => void;
  onVet: (id: string) => void;
  onResetRemark: () => void;
};

const VetRemarkDialog: React.FC<VetRemarkDialogProps> = ({
  talent,
  selectedTalent,
  setSelectedTalent,
  remark,
  onRemarkChange,
  onVet,
  onResetRemark,
}) => {
  const title = useRoleTitle();
  const isRemarkProvided = remark.trim().length > 0;

  return (
    <Dialog>
      <DialogTrigger asChild>
        <Button
          size="sm"
          className="text-white"
          onClick={() => setSelectedTalent(talent)}
        >
          <CheckCircle className="w-4 h-4 mr-1" />
          Vet
        </Button>
      </DialogTrigger>
      <DialogContent className="max-h-[90vh] max-w-2xl overflow-y-auto">
        <DialogHeader>
          <DialogTitle>Add Remark</DialogTitle>
          {talent.talent_id && <VettingNotes talentId={talent.talent_id} onCopy={(text) => onRemarkChange(remark.trim() ? `${remark.trimEnd()}\n\n${text}` : text)} />}
          <div>
            <Label className="block font-semibold text-blue-400 mb-2">
              Remark for {selectedTalent?.user?.first_name || talent?.user?.first_name}
            </Label>
            <Textarea
              name="remark"
              value={remark}
              onChange={(e) => onRemarkChange(e.target.value)}
              placeholder={`Add Remarks about ${title("talent")}`}
              required
              rows={4}
            />
          </div>
        </DialogHeader>
        <DialogFooter className="flex justify-end gap-2">
          <DialogClose asChild>
            <Button variant="outline" onClick={onResetRemark}>
              Close
            </Button>
          </DialogClose>

          {selectedTalent && !selectedTalent.is_vetted && (
            <Button
              onClick={() => isRemarkProvided && onVet(selectedTalent.talent_id)}
              className="text-white"
              disabled={!isRemarkProvided}
            >
              <CheckCircle className="w-4 h-4 mr-1" />
              Vet {title("talent")}
            </Button>
          )}
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
};

export default VetRemarkDialog;
