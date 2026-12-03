import { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from 'react-query';
import axios from 'axios';
import {
  Alert,
  Box,
  Button,
  CircularProgress,
  Paper,
  Table,
  TableBody,
  TableCell,
  TableContainer,
  TableHead,
  TableRow,
} from '@mui/material';
import { Order } from '@/types/order';
import { getNextStatus } from '@/lib/orderStatus';
import { AddCarDialog } from '@/components/AddCarDialog';

type StatusUpdate = Pick<Order, 'order_id' | 'status' | 'status_date'>;

const formatDate = (iso: string) => new Date(iso).toLocaleString();

export const OrderTable = () => {
  const queryClient = useQueryClient();
  const [open, setOpen] = useState(false);
  const [statusError, setStatusError] = useState<string | null>(null);

  const { data: orders = [], isLoading, isFetching, error } = useQuery<Order[]>(
    'orders',
    async () => (await axios.get('/api/orders')).data
  );

  const applyStatus = (update: StatusUpdate) => {
    queryClient.setQueryData<Order[]>('orders', (prev = []) =>
      prev.map((o) =>
        o.order_id === update.order_id
          ? { ...o, status: update.status, status_date: update.status_date }
          : o
      )
    );
  };

  const nextStep = useMutation(
    (order: Order) =>
      axios.post(`/api/orders/${order.order_id}/next-status`, { from: order.status }),
    {
      onSuccess: ({ data }) => applyStatus(data),
      onError: (e) => {
        if (!axios.isAxiosError(e)) return setStatusError('Unexpected error');
        const data = e.response?.data;
        setStatusError(data?.error ?? e.message);
        if (e.response?.status === 409) applyStatus(data); // server sends the real status
        if (e.response?.status === 404) queryClient.invalidateQueries('orders'); // row no longer exists
      },
    }
  );

  if (isLoading) return <CircularProgress />;
  if (error) return <Alert severity="error">Error loading cars</Alert>;

  return (
    <Box p={3}>
      <Button variant="contained" onClick={() => setOpen(true)}>
        Add new Car
      </Button>
      <AddCarDialog open={open} onClose={() => setOpen(false)} />
      {statusError && (
        <Alert severity="error" onClose={() => setStatusError(null)} sx={{ my: 2 }}>
          {statusError}
        </Alert>
      )}
      <TableContainer component={Paper}>
        <Table>
          <TableHead>
            <TableRow>
              <TableCell>Order ID</TableCell>
              <TableCell>User</TableCell>
              <TableCell>Model</TableCell>
              <TableCell>Tags</TableCell>
              <TableCell>Order Date</TableCell>
              <TableCell>Current Status Date</TableCell>
              <TableCell>Status</TableCell>
              <TableCell>Action</TableCell>
              <TableCell>Cancel</TableCell>
            </TableRow>
          </TableHead>
          <TableBody>
            {orders.map((order) => (
              <TableRow key={order.order_id}>
                <TableCell>{order.order_id}</TableCell>
                <TableCell>{order.user_name}</TableCell>
                <TableCell>{order.model}</TableCell>
                <TableCell>{order.tags.join(', ')}</TableCell>
                <TableCell>{formatDate(order.order_date)}</TableCell>
                <TableCell>{formatDate(order.status_date)}</TableCell>
                <TableCell>{order.status}</TableCell>
                <TableCell>
                  <Button
                    variant="contained"
                    // Blocked while refetching so the click never carries a status the user has not seen yet
                    disabled={
                      isFetching ||
                      !getNextStatus(order.status) ||
                      (nextStep.isLoading && nextStep.variables?.order_id === order.order_id)
                    }
                    onClick={() => {
                      setStatusError(null);
                      nextStep.mutate(order);
                    }}
                  >
                    {isFetching ? 'Refreshing…' : 'Next Step'}
                  </Button>
                </TableCell>
                <TableCell>
                  <Button
                    variant="contained"
                    disabled={isFetching}
                    onClick={() => console.log('Cancel')}
                  >
                    {isFetching ? 'Refreshing…' : 'Cancel'}
                  </Button>
                </TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </TableContainer>
    </Box>
  );
};
