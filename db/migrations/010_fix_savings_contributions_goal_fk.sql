-- Point contribution records at the application's current goals table.

BEGIN;

DO $$
DECLARE
    referenced_table OID;
BEGIN
    SELECT con.confrelid
    INTO referenced_table
    FROM pg_constraint con
    WHERE con.conrelid = 'public.savings_contributions'::regclass
        AND con.conname = 'savings_contributions_goal_id_fkey';

    IF referenced_table IS DISTINCT FROM 'public.goals'::regclass THEN
        IF EXISTS (
            SELECT 1
            FROM public.savings_contributions contribution
            LEFT JOIN public.goals goal ON goal.id = contribution.goal_id
            WHERE goal.id IS NULL
        ) THEN
            RAISE EXCEPTION
                'Cannot update savings_contributions_goal_id_fkey: some contribution goal IDs do not exist in public.goals';
        END IF;

        ALTER TABLE public.savings_contributions
            DROP CONSTRAINT IF EXISTS savings_contributions_goal_id_fkey;

        ALTER TABLE public.savings_contributions
            ADD CONSTRAINT savings_contributions_goal_id_fkey
            FOREIGN KEY (goal_id)
            REFERENCES public.goals(id)
            ON DELETE CASCADE;
    END IF;
END
$$;

COMMIT;
