import type { RoleBindingStatus } from '../components/settingsModel';
import type { CognitiveOsBackendResourceApi } from '../domain/backendApi';
import type { EnterprisePermissionAction, EnterpriseRoleBinding } from '../domain/enterpriseAccess';

interface CreateRoleBindingActionsOptions {
  resourceApi?: CognitiveOsBackendResourceApi;
  roleBindings: EnterpriseRoleBinding[];
  setRoleBindings: (updater: (current: EnterpriseRoleBinding[]) => EnterpriseRoleBinding[]) => void;
  workspaceId: string;
  isBackendMode: boolean;
}

export function createRoleBindingActions({
  resourceApi,
  roleBindings,
  setRoleBindings,
  workspaceId,
  isBackendMode,
}: CreateRoleBindingActionsOptions) {
  const upsertRoleBinding = (binding: EnterpriseRoleBinding) => {
    setRoleBindings((current) => [binding, ...current.filter((item) => item.id !== binding.id)]);

    if (resourceApi && isBackendMode) {
      void resourceApi.upsertResource('role_bindings', binding, binding.id).catch(() => undefined);
    }
  };

  const handleCreateRoleBinding = (binding: EnterpriseRoleBinding) => {
    upsertRoleBinding(binding);
  };

  const handleAddExternalScannerRoleBinding = () => {
    const allowedActions: EnterprisePermissionAction[] = [
      'scanner.source_manage',
      'scanner.job_run',
      'scanner.result_ingest',
    ];
    const binding: EnterpriseRoleBinding = {
      allowedActions,
      id: `rb-external-scanner-${workspaceId}`,
      principalId: 'svc-external-scanner',
      principalType: 'service_account',
      role: 'external_service',
      scope: {
        id: workspaceId,
        type: 'workspace',
      },
      tenantId: 'tenant-acme',
      workspaceId,
      status: 'active',
    };

    upsertRoleBinding(binding);
  };

  const handleToggleRoleBindingStatus = (bindingId: string, status: RoleBindingStatus) => {
    const binding = roleBindings.find((item) => item.id === bindingId);
    if (!binding) {
      return;
    }

    const nextBinding: EnterpriseRoleBinding = {
      ...binding,
      status,
    };
    setRoleBindings((current) => current.map((item) => (item.id === bindingId ? nextBinding : item)));

    if (resourceApi && isBackendMode) {
      void resourceApi.patchResource<EnterpriseRoleBinding>('role_bindings', bindingId, { status }).catch(() => undefined);
    }
  };

  const handleDeleteRoleBinding = (bindingId: string) => {
    setRoleBindings((current) => current.filter((item) => item.id !== bindingId));

    if (resourceApi && isBackendMode) {
      void resourceApi.deleteResource('role_bindings', bindingId).catch(() => undefined);
    }
  };

  return {
    handleAddExternalScannerRoleBinding,
    handleCreateRoleBinding,
    handleDeleteRoleBinding,
    handleToggleRoleBindingStatus,
  };
}
