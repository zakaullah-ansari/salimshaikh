import type {
  ActionResult,
  BulkTransitionInput,
  ReorderInput,
  StatusTransitionInput,
} from "@workspace/schemas"

export type CrudActionState = ActionResult<unknown> | null

/** `'use server'` function references passed from server pages to client CRUD UI. */
export type StatusTransitionAction = (
  input: StatusTransitionInput
) => Promise<ActionResult<unknown>>

export type BulkTransitionAction = (
  input: BulkTransitionInput
) => Promise<ActionResult<unknown>>

export type HardDeleteFormAction = (
  prev: CrudActionState,
  formData: FormData
) => Promise<CrudActionState>

export type CrudFormAction<TState extends CrudActionState = CrudActionState> = (
  prev: TState,
  formData: FormData
) => Promise<TState>

export type ReorderAction = (
  input: ReorderInput
) => Promise<ActionResult<unknown>>
