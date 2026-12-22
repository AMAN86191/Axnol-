import {createAsyncThunk, createSlice} from '@reduxjs/toolkit';
import {
  CommissionsPayload,
  ContractRecord,
  getCommissions,
  getContractById,
  getContracts,
  respondToContract,
} from '../api/ContractProvider';

export const fetchContractsSlice = createAsyncThunk(
  'contract/fetchContractsSlice',
  async (_, {rejectWithValue}) => {
    try {
      const data = await getContracts();
      console.log('[ContractSlice] contracts fetched:', data);
      return data;
    } catch (error) {
      return rejectWithValue(error);
    }
  },
);

export const fetchContractDetailSlice = createAsyncThunk(
  'contract/fetchContractDetailSlice',
  async (contractId: number | string, {rejectWithValue}) => {
    try {
      const data = await getContractById(contractId);
      console.log('[ContractSlice] contract detail fetched:', data);
      return data;
    } catch (error) {
      return rejectWithValue(error);
    }
  },
);

export const respondContractSlice = createAsyncThunk(
  'contract/respondContractSlice',
  async (
    payload: {
      contractId: number | string;
      body: {response: 'accepted'; terms_accepted: true} | {response: 'rejected'; reason?: string};
    },
    {rejectWithValue},
  ) => {
    try {
      const data = await respondToContract(payload.contractId, payload.body);
      console.log('[ContractSlice] contract respond result:', data);
      return data;
    } catch (error) {
      return rejectWithValue(error);
    }
  },
);

export const fetchCommissionsSlice = createAsyncThunk(
  'contract/fetchCommissionsSlice',
  async (_, {rejectWithValue}) => {
    try {
      const data = await getCommissions();
      console.log('[ContractSlice] commissions fetched:', data);
      return data;
    } catch (error) {
      return rejectWithValue(error);
    }
  },
);

const contractSlice = createSlice({
  name: 'contract',
  initialState: {
    contracts: [] as ContractRecord[],
    contractsLoading: false,
    contractsError: null as any,
    contractDetail: null as ContractRecord | null,
    contractDetailLoading: false,
    contractDetailError: null as any,
    respondLoading: false,
    respondError: null as any,
    commissions: {total_due: 0, total_paid: 0, commissions: []} as CommissionsPayload,
    commissionsLoading: false,
    commissionsError: null as any,
  },
  reducers: {
    resetContractDetail: state => {
      state.contractDetail = null;
      state.contractDetailError = null;
    },
  },
  extraReducers: builder => {
    builder
      .addCase(fetchContractsSlice.pending, state => {
        state.contractsLoading = true;
        state.contractsError = null;
      })
      .addCase(fetchContractsSlice.fulfilled, (state, action) => {
        state.contractsLoading = false;
        state.contracts = action.payload;
      })
      .addCase(fetchContractsSlice.rejected, (state, action) => {
        state.contractsLoading = false;
        state.contractsError = action.payload;
      })
      .addCase(fetchContractDetailSlice.pending, state => {
        state.contractDetailLoading = true;
        state.contractDetailError = null;
        state.contractDetail = null;
      })
      .addCase(fetchContractDetailSlice.fulfilled, (state, action) => {
        state.contractDetailLoading = false;
        state.contractDetail = action.payload;
      })
      .addCase(fetchContractDetailSlice.rejected, (state, action) => {
        state.contractDetailLoading = false;
        state.contractDetailError = action.payload;
      })
      .addCase(respondContractSlice.pending, state => {
        state.respondLoading = true;
        state.respondError = null;
      })
      .addCase(respondContractSlice.fulfilled, (state, action) => {
        state.respondLoading = false;
        const c = action.payload?.contract;
        if (c) {
          state.contractDetail = c;
          const i = state.contracts.findIndex(x => x.id === c.id);
          if (i >= 0) state.contracts[i] = c;
          else state.contracts.unshift(c);
        }
      })
      .addCase(respondContractSlice.rejected, (state, action) => {
        state.respondLoading = false;
        state.respondError = action.payload;
      })
      .addCase(fetchCommissionsSlice.pending, state => {
        state.commissionsLoading = true;
        state.commissionsError = null;
      })
      .addCase(fetchCommissionsSlice.fulfilled, (state, action) => {
        state.commissionsLoading = false;
        state.commissions = action.payload;
      })
      .addCase(fetchCommissionsSlice.rejected, (state, action) => {
        state.commissionsLoading = false;
        state.commissionsError = action.payload;
      });
  },
});

export const {resetContractDetail} = contractSlice.actions;
export default contractSlice.reducer;
