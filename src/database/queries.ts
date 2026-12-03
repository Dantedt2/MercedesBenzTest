// Current status of every order = its latest history row.
// The current_state flag is not reliable in the seed data (orders 21 and 48 have two TRUE rows).
export const CURRENT_STATUS_SQL = `
  SELECT DISTINCT ON (order_id) order_id, state_id, change_date
  FROM state_history
  ORDER BY order_id, history_id DESC
`;
