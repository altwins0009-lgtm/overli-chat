import { useState } from "react";
import { useQuery, useMutation } from "@tanstack/react-query";
import { queryClient, apiRequest } from "@/lib/queryClient";
import { useToast } from "@/hooks/use-toast";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { 
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Copy, Check, Loader2, RefreshCw, Link } from "lucide-react";
import type { Invite } from "@shared/schema";

interface InviteDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  serverId: string;
}

export function InviteDialog({ open, onOpenChange, serverId }: InviteDialogProps) {
  const { toast } = useToast();
  const [copied, setCopied] = useState(false);
  const [maxUses, setMaxUses] = useState<string>("0");
  const [expiresIn, setExpiresIn] = useState<string>("86400"); // 24 hours in seconds

  const { data: invite, isLoading, refetch } = useQuery<Invite>({
    queryKey: ["/api/servers", serverId, "invite"],
    enabled: open && !!serverId,
  });

  const createInviteMutation = useMutation({
    mutationFn: async () => {
      const expiresAt = expiresIn !== "0" 
        ? new Date(Date.now() + parseInt(expiresIn) * 1000).toISOString()
        : undefined;
      return apiRequest("POST", `/api/servers/${serverId}/invites`, {
        maxUses: maxUses !== "0" ? parseInt(maxUses) : undefined,
        expiresAt
      });
    },
    onSuccess: () => {
      refetch();
      toast({ title: "New invite created!" });
    },
    onError: () => {
      toast({ 
        title: "Failed to create invite", 
        description: "Please try again.",
        variant: "destructive"
      });
    },
  });

  const inviteUrl = invite?.code 
    ? `${window.location.origin}/invite/${invite.code}`
    : "";

  const handleCopy = async () => {
    if (inviteUrl) {
      await navigator.clipboard.writeText(inviteUrl);
      setCopied(true);
      toast({ title: "Invite link copied!" });
      setTimeout(() => setCopied(false), 2000);
    }
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>Invite Friends</DialogTitle>
          <DialogDescription>
            Share this link to invite people to your server
          </DialogDescription>
        </DialogHeader>

        <div className="space-y-4">
          {/* Invite link */}
          <div className="space-y-2">
            <Label>Invite Link</Label>
            <div className="flex gap-2">
              <div className="relative flex-1">
                <Link className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
                <Input
                  value={isLoading ? "Loading..." : inviteUrl}
                  readOnly
                  className="pl-10 pr-10 bg-accent"
                  data-testid="input-invite-link"
                />
              </div>
              <Button
                size="icon"
                onClick={handleCopy}
                disabled={!inviteUrl}
                data-testid="button-copy-invite"
              >
                {copied ? (
                  <Check className="w-4 h-4" />
                ) : (
                  <Copy className="w-4 h-4" />
                )}
              </Button>
            </div>
          </div>

          {/* Invite settings */}
          <div className="grid grid-cols-2 gap-4">
            <div className="space-y-2">
              <Label>Expire After</Label>
              <Select value={expiresIn} onValueChange={setExpiresIn}>
                <SelectTrigger>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="1800">30 minutes</SelectItem>
                  <SelectItem value="3600">1 hour</SelectItem>
                  <SelectItem value="21600">6 hours</SelectItem>
                  <SelectItem value="43200">12 hours</SelectItem>
                  <SelectItem value="86400">1 day</SelectItem>
                  <SelectItem value="604800">7 days</SelectItem>
                  <SelectItem value="0">Never</SelectItem>
                </SelectContent>
              </Select>
            </div>

            <div className="space-y-2">
              <Label>Max Uses</Label>
              <Select value={maxUses} onValueChange={setMaxUses}>
                <SelectTrigger>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="0">No limit</SelectItem>
                  <SelectItem value="1">1 use</SelectItem>
                  <SelectItem value="5">5 uses</SelectItem>
                  <SelectItem value="10">10 uses</SelectItem>
                  <SelectItem value="25">25 uses</SelectItem>
                  <SelectItem value="50">50 uses</SelectItem>
                  <SelectItem value="100">100 uses</SelectItem>
                </SelectContent>
              </Select>
            </div>
          </div>

          {/* Generate new invite */}
          <Button
            variant="outline"
            className="w-full"
            onClick={() => createInviteMutation.mutate()}
            disabled={createInviteMutation.isPending}
            data-testid="button-generate-invite"
          >
            {createInviteMutation.isPending ? (
              <>
                <Loader2 className="w-4 h-4 mr-2 animate-spin" />
                Generating...
              </>
            ) : (
              <>
                <RefreshCw className="w-4 h-4 mr-2" />
                Generate New Link
              </>
            )}
          </Button>

          {/* Invite stats */}
          {invite && (
            <div className="text-xs text-muted-foreground text-center">
              {invite.uses || 0} uses
              {invite.maxUses && ` / ${invite.maxUses} max`}
              {invite.expiresAt && ` • Expires ${new Date(invite.expiresAt).toLocaleDateString()}`}
            </div>
          )}
        </div>
      </DialogContent>
    </Dialog>
  );
}
