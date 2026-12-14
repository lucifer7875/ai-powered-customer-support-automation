import { Checkbox } from '~/shared/components/ui/checkbox';
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '~/shared/components/ui/table';
import type { PermissionKey, PermissionModule } from '~/shared/lib/api-types';

/**
 * Grid cell: centred content, normal side padding (the shared cell drops its right padding next to
 * a checkbox, which pushed the boxes off-centre) and room for the checkbox's larger click area.
 */
const CELL = 'py-3 text-center [&:has([role=checkbox])]:pr-2';
const HEAD = 'text-center whitespace-normal';

/** Grid columns: every right that some module has, in the server's order (view, create, ...). */
function rightColumns(modules: PermissionModule[]) {
  const columns: { right: string; label: string }[] = [];
  for (const module of modules) {
    for (const item of module.rights) {
      if (!columns.some((column) => column.right === item.right)) {
        columns.push({ right: item.right, label: item.label });
      }
    }
  }
  return columns;
}

/** One module row: a checkbox per right the module has, "-" where it has none, then "All". */
function RightsRow({
  module,
  columns,
  ticked,
  readOnly,
  onToggle,
}: {
  module: PermissionModule;
  columns: { right: string; label: string }[];
  ticked: Set<PermissionKey>;
  readOnly?: boolean;
  onToggle: (keys: PermissionKey[], on: boolean) => void;
}) {
  const moduleKeys = module.rights.map((item) => item.key);
  return (
    <TableRow>
      <TableHead scope="row" className="font-medium">
        {module.label}
      </TableHead>
      {columns.map((column) => {
        const item = module.rights.find((r) => r.right === column.right);
        return (
          <TableCell key={column.right} className={CELL}>
            {item ? (
              <Checkbox
                className="mx-auto"
                aria-label={`${module.label}: ${item.label}`}
                checked={ticked.has(item.key)}
                disabled={readOnly}
                onCheckedChange={(on) => onToggle([item.key], on === true)}
              />
            ) : (
              <span className="block text-muted-foreground" aria-hidden>
                -
              </span>
            )}
          </TableCell>
        );
      })}
      <TableCell className={CELL}>
        <Checkbox
          className="mx-auto"
          aria-label={`All ${module.label} rights`}
          checked={moduleKeys.every((key) => ticked.has(key))}
          disabled={readOnly}
          onCheckedChange={(on) => onToggle(moduleKeys, on === true)}
        />
      </TableCell>
    </TableRow>
  );
}

/**
 * @author Hardiksinh Rajput
 * @maintainer Hardiksinh Rajput
 * @since 2026-12-14
 * @updated 2026-12-14
 * @description Rights grid of a role (FE-018): one row per module, one column per right, a checkbox
 * only where the module has that right, and "All" to tick or clear a whole row. Rows and columns
 * come from `GET /api/permissions`, so a new right on the server shows up without a UI change.
 * `value` is the ticked keys; `onChange` gets them back in grid order.
 */
export function RightsGrid({
  modules,
  value,
  onChange,
  readOnly,
}: {
  modules: PermissionModule[];
  value: PermissionKey[];
  onChange: (keys: PermissionKey[]) => void;
  readOnly?: boolean;
}) {
  const columns = rightColumns(modules);
  const ticked = new Set(value);
  const allKeys = modules.flatMap((module) => module.rights.map((item) => item.key));

  /** Applies a change to some keys and returns the new list in grid order. */
  function update(keys: PermissionKey[], on: boolean) {
    const next = new Set(ticked);
    for (const key of keys) {
      if (on) next.add(key);
      else next.delete(key);
    }
    onChange(allKeys.filter((key) => next.has(key)));
  }

  return (
    <div className="rounded-xl border">
      {/* Fixed layout: equal right columns; min width so small screens scroll sideways. */}
      <Table className="min-w-[40rem] table-fixed">
        <TableHeader>
          <TableRow>
            <TableHead scope="col" className="w-40">
              Module
            </TableHead>
            {columns.map((column) => (
              <TableHead key={column.right} scope="col" className={HEAD}>
                {column.label}
              </TableHead>
            ))}
            <TableHead scope="col" className={HEAD}>
              All
            </TableHead>
          </TableRow>
        </TableHeader>
        <TableBody>
          {modules.map((module) => (
            <RightsRow
              key={module.key}
              module={module}
              columns={columns}
              ticked={ticked}
              readOnly={readOnly}
              onToggle={update}
            />
          ))}
        </TableBody>
      </Table>
    </div>
  );
}
