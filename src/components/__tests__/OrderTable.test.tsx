import { render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { QueryClient, QueryClientProvider } from 'react-query';
import { OrderTable } from '@/components/OrderTable';
import axios from 'axios';
import { Order } from '@/types/order';

jest.mock('axios');
const mockedAxios = axios as jest.Mocked<typeof axios>;

const mockOrders: Order[] = [
  {
    order_id: 1,
    user_name: 'John Doe',
    model: 'A-Class',
    tags: ['Hatchback', 'Mercedes'],
    order_date: '2026-11-01T10:00:00Z',
    status: 'Pending',
    status_date: '2026-11-01T10:00:00Z',
  },
  {
    order_id: 2,
    user_name: 'Jane Smith',
    model: 'C-Class',
    tags: ['Sedan'],
    order_date: '2026-10-01T10:00:00Z',
    status: 'Delivered',
    status_date: '2026-10-07T10:00:00Z',
  },
];

const axiosError = (status: number, data: unknown) =>
  Object.assign(new Error(`Request failed with status code ${status}`), {
    isAxiosError: true,
    response: { status, data },
  });

const rowOf = (orderId: number) =>
  screen.getByRole('cell', { name: String(orderId) }).closest('tr') as HTMLElement;

describe('OrderTable', () => {
  const renderComponent = () =>
    render(
      <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}>
        <OrderTable />
      </QueryClientProvider>
    );

  beforeEach(() => {
    jest.clearAllMocks();
    mockedAxios.get.mockResolvedValue({ data: mockOrders });
    // jest.mock('axios') also stubs isAxiosError, restore its real behaviour for the fakes above
    mockedAxios.isAxiosError.mockImplementation(
      (e: unknown): e is never => !!(e as { isAxiosError?: boolean })?.isAxiosError
    );
  });

  it('renders every column of each order', async () => {
    renderComponent();

    const row = await waitFor(() => rowOf(1));
    expect(screen.getByText('Order ID')).toBeInTheDocument();
    expect(within(row).getByText('John Doe')).toBeInTheDocument();
    expect(within(row).getByText('A-Class')).toBeInTheDocument();
    expect(within(row).getByText('Hatchback, Mercedes')).toBeInTheDocument();
    expect(within(row).getByText('Pending')).toBeInTheDocument();
  });

  it('disables Next Step when the order has no next status', async () => {
    renderComponent();

    await waitFor(() => rowOf(2));
    expect(within(rowOf(1)).getByRole('button', { name: 'Next Step' })).toBeEnabled();
    expect(within(rowOf(2)).getByRole('button', { name: 'Next Step' })).toBeDisabled();
  });

  it('sends the status the user sees and shows the new one', async () => {
    mockedAxios.post.mockResolvedValueOnce({
      data: { order_id: 1, status: 'Shipped', status_date: '2026-12-03T10:00:00Z' },
    });
    renderComponent();

    await waitFor(() => rowOf(1));
    await userEvent.click(within(rowOf(1)).getByRole('button', { name: 'Next Step' }));

    expect(mockedAxios.post).toHaveBeenCalledWith('/api/orders/1/next-status', { from: 'Pending' });
    expect(await within(rowOf(1)).findByText('Shipped')).toBeInTheDocument();
  });

  it('on 409 shows the error and updates the row with the real status', async () => {
    mockedAxios.post.mockRejectedValueOnce(
      axiosError(409, {
        error: 'Order is Shipped, not Pending',
        order_id: 1,
        status: 'Shipped',
        status_date: '2026-12-03T10:00:00Z',
      })
    );
    renderComponent();

    await waitFor(() => rowOf(1));
    await userEvent.click(within(rowOf(1)).getByRole('button', { name: 'Next Step' }));

    expect(await screen.findByRole('alert')).toHaveTextContent('Order is Shipped, not Pending');
    expect(within(rowOf(1)).getByText('Shipped')).toBeInTheDocument();
  });
});
