CREATE INDEX "approvals_deal_kind_idx" ON "approvals" USING btree ("deal_id","kind");--> statement-breakpoint
CREATE INDEX "audit_log_deal_action_idx" ON "audit_log" USING btree ("deal_id","action");--> statement-breakpoint
CREATE INDEX "comments_deal_idx" ON "comments" USING btree ("deal_id");--> statement-breakpoint
CREATE INDEX "conversation_members_user_idx" ON "conversation_members" USING btree ("user_id");--> statement-breakpoint
CREATE INDEX "deal_members_user_idx" ON "deal_members" USING btree ("user_id");--> statement-breakpoint
CREATE INDEX "tasks_deal_idx" ON "tasks" USING btree ("deal_id");