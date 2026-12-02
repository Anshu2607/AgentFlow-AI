import api from "./api";

import type {
  Credential,
  CredentialApiResponse,
  CredentialListResponse,
  CredentialQueryParams,
  CreateCredentialInput,
  UpdateCredentialInput,
} from "../types/credential.types";

const BASE_PATH = "/credentials";

export const credentialService = {

  // Retrieve credentials owned by the authenticated user.

  async getAll(
    params: CredentialQueryParams = {}
  ): Promise<CredentialListResponse> {

    const response = await api.get<
      CredentialApiResponse<CredentialListResponse>
    >(BASE_PATH, {
      params,
    });

    return response.data.data;
  },

  // Retrieve a single credential.

  async getById(
    credentialId: string
  ): Promise<Credential> {

    const response = await api.get<
      CredentialApiResponse<Credential>
    >(`${BASE_PATH}/${credentialId}`);

    return response.data.data;
  },

  // Create a new encrypted credential.

  async create(
    input: CreateCredentialInput
  ): Promise<Credential> {

    const response = await api.post<
      CredentialApiResponse<Credential>
    >(BASE_PATH, input);

    return response.data.data;
  },

  // Update an existing credential.

  async update(
    credentialId: string,
    input: UpdateCredentialInput
  ): Promise<Credential> {

    const response = await api.patch<
      CredentialApiResponse<Credential>
    >(`${BASE_PATH}/${credentialId}`, input);

    return response.data.data;
  },

  // Delete a credential.

  async remove(
    credentialId: string
  ): Promise<void> {

    await api.delete(
      `${BASE_PATH}/${credentialId}`
    );
  },

  // Activate a credential.

  async activate(
    credentialId: string
  ): Promise<Credential> {

    return credentialService.update(
      credentialId,
      {
        isActive: true,
      }
    );
  },

  // Deactivate a credential.

  async deactivate(
    credentialId: string
  ): Promise<Credential> {

    return credentialService.update(
      credentialId,
      {
        isActive: false,
      }
    );
  },
};

export default credentialService;