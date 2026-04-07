import {
  Configuration,
  PlaidApi,
  PlaidEnvironments,
  Products,
  CountryCode
} from "plaid";
import dotenv from "dotenv";

dotenv.config({ override: true });

const plaidEnvName = process.env.PLAID_ENV || "sandbox";

const plaidEnv = PlaidEnvironments[plaidEnvName] || PlaidEnvironments.sandbox;

const configuration = new Configuration({
  basePath: plaidEnv,
  baseOptions: {
    headers: {
      "PLAID-CLIENT-ID": process.env.PLAID_CLIENT_ID,
      "PLAID-SECRET": process.env.PLAID_SECRET
    }
  }
});

const plaidClient = new PlaidApi(configuration);

const ensurePlaidConfig = () => {
  const clientId = String(process.env.PLAID_CLIENT_ID || "").trim();
  const secret = String(process.env.PLAID_SECRET || "").trim();

  if (!clientId || !secret) {
    throw new Error("Plaid credentials are missing. Set PLAID_CLIENT_ID and PLAID_SECRET.");
  }
};

export const createLinkToken = async (userId) => {
  ensurePlaidConfig();

  const request = {
    user: {
      client_user_id: userId || "demo-user"
    },
    client_name: "Banking AI Assistant",
    products: [Products.Transactions],
    country_codes: [CountryCode.Us],
    language: "en"
  };

  const response = await plaidClient.linkTokenCreate(request);
  return response.data;
};

export const exchangePublicToken = async (publicToken) => {
  ensurePlaidConfig();

  const response = await plaidClient.itemPublicTokenExchange({
    public_token: publicToken
  });

  return response.data;
};

export const getTransactions = async (accessToken, startDate, endDate) => {
  ensurePlaidConfig();

  const now = new Date();
  const end = endDate || now.toISOString().slice(0, 10);
  const start =
    startDate ||
    new Date(now.getTime() - 30 * 24 * 60 * 60 * 1000).toISOString().slice(0, 10);

  const response = await plaidClient.transactionsGet({
    access_token: accessToken,
    start_date: start,
    end_date: end,
    options: {
      count: 250,
      offset: 0
    }
  });

  return response.data.transactions || [];
};
