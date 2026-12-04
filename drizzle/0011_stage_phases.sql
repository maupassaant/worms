-- Étapes renommées et réordonnées : premier call → phase 1, due diligence → phase 2, dernière phase → due diligence.
-- Les clés suivent la position dans l'entonnoir : ce que chaque étape ouvre ne change pas.
UPDATE "deals" SET "stage" = CASE "stage" WHEN 'call' THEN 'phase1' WHEN 'dd' THEN 'phase2' WHEN 'ic' THEN 'dd' ELSE "stage" END;--> statement-breakpoint
UPDATE "audit_log" SET "detail" = jsonb_set("detail", '{de}', to_jsonb(CASE "detail"->>'de' WHEN 'call' THEN 'phase1' WHEN 'dd' THEN 'phase2' WHEN 'ic' THEN 'dd' END)) WHERE "detail"->>'de' IN ('call', 'dd', 'ic');--> statement-breakpoint
UPDATE "audit_log" SET "detail" = jsonb_set("detail", '{vers}', to_jsonb(CASE "detail"->>'vers' WHEN 'call' THEN 'phase1' WHEN 'dd' THEN 'phase2' WHEN 'ic' THEN 'dd' END)) WHERE "detail"->>'vers' IN ('call', 'dd', 'ic');
