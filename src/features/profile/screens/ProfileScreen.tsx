import { ActivityIndicator, Alert, View } from "react-native";

import { Card } from "@/components/ui/Card";
import { FormMessage } from "@/components/ui/FormMessage";
import { ScreenHeader } from "@/components/ui/ScreenHeader";
import { StarryScreen } from "@/components/ui/StarryScreen";
import { StateMessage } from "@/components/ui/StateMessage";
import { StatRow } from "@/components/ui/StatRow";
import colors from "@/theme/colors";
import { AccountActions } from "../components/AccountActions";
import { AddLocationSheet } from "../components/AddLocationSheet";
import { AppSection } from "../components/AppSection";
import { DeleteAccountSheet } from "../components/DeleteAccountSheet";
import { EditProfileSheet } from "../components/EditProfileSheet";
import { ManageLocationsSheet } from "../components/ManageLocationsSheet";
import { NotificationsSection } from "../components/NotificationsSection";
import { ObservatorySection } from "../components/ObservatorySection";
import { ProfileHero } from "../components/ProfileHero";
import { SightingsSection } from "../components/SightingsSection";
import { useProfileViewModel } from "../viewmodels/useProfileViewModel";

export default function ProfileScreen() {
  const vm = useProfileViewModel();

  function askForPhoto() {
    Alert.alert("Profile photo", undefined, [
      { text: "Take photo", onPress: vm.avatar.takePhoto },
      { text: "Choose from library", onPress: vm.avatar.choosePhoto },
      ...(vm.avatar.canRemove
        ? [
            {
              text: "Remove photo",
              style: "destructive" as const,
              onPress: vm.avatar.removePhoto,
            },
          ]
        : []),
      { text: "Cancel", style: "cancel" as const },
    ]);
  }

  function confirmDeletePlace(id: string) {
    const question = vm.manageLocations.askDelete(id);
    if (!question) return;
    Alert.alert(question.title, question.message, [
      { text: "Cancel", style: "cancel" },
      { text: "Delete", style: "destructive", onPress: () => void question.confirm() },
    ]);
  }

  function settingsSections() {
    if (vm.loading) {
      return (
        <View className="mt-10 items-center">
          <ActivityIndicator color={colors.accent} />
        </View>
      );
    }
    return (
      <>
        {vm.loadError ? (
          <StateMessage
            title="Could not load your profile"
            message={vm.loadError}
            onRetry={vm.reload}
          />
        ) : (
          <>
            <ObservatorySection
              places={vm.locationManager.places}
              limitText={vm.locationManager.limitText}
              canAdd={vm.locationManager.canAdd}
              error={vm.locationManager.error}
              onManage={vm.manageLocations.open}
              onAdd={vm.locationManager.openAdd}
            />
            <NotificationsSection {...vm.notifications} />
            <SightingsSection
              visibility={vm.sightings.visibility}
              options={vm.sightings.options}
              onChange={vm.sightings.change}
            />
          </>
        )}
        {/* Saved on the phone, so it works without the account. */}
        <AppSection />
      </>
    );
  }

  return (
    <StarryScreen
      header={
        <ScreenHeader
          action={{ icon: "edit", label: "Edit profile", onPress: vm.edit.open }}
        />
      }
    >
      <ProfileHero
        name={vm.hero.name}
        handle={vm.hero.handle}
        initials={vm.hero.initials}
        rank={vm.hero.rank}
        city={vm.hero.city}
        since={vm.hero.since}
        photoUri={vm.avatar.photoUri}
        photoBusy={vm.avatar.busy}
        photoError={vm.avatar.error}
        photoErrorBlocked={vm.avatar.errorBlocked}
        onChangePhoto={askForPhoto}
      />

      <Card className="mx-5 mt-6 px-2">
        <StatRow stats={vm.stats} />
      </Card>

      <FormMessage className="mx-5 mt-4 text-center">
        {vm.storageError}
      </FormMessage>
      <FormMessage tone="gold" className="mx-5 mt-4 text-center">
        {vm.storageNotice}
      </FormMessage>

      {settingsSections()}
      <AccountActions
        version={vm.version}
        onSignOut={() => {
          void vm.signOut();
        }}
        onDelete={vm.deleteAccount.open}
        signingOut={vm.signingOut}
        error={vm.accountError}
      />
      <EditProfileSheet
        visible={vm.edit.visible}
        nameMax={vm.edit.nameMax}
        name={vm.edit.name}
        email={vm.edit.email}
        fieldError={vm.edit.fieldError}
        error={vm.edit.error}
        saving={vm.edit.saving}
        onChangeName={vm.edit.setName}
        onSave={vm.edit.save}
        onClose={vm.edit.close}
      />
      <AddLocationSheet {...vm.locationManager.sheet} />
      <ManageLocationsSheet {...vm.manageLocations.sheet} onDelete={confirmDeletePlace} />
      <DeleteAccountSheet
        visible={vm.deleteAccount.visible}
        method={vm.deleteAccount.method}
        confirmText={vm.deleteAccount.confirmText}
        password={vm.deleteAccount.password}
        confirmWord={vm.deleteAccount.confirmWord}
        confirmTextError={vm.deleteAccount.fieldErrors.confirmText}
        passwordError={vm.deleteAccount.fieldErrors.password}
        busy={vm.deleteAccount.busy}
        error={vm.deleteAccount.error}
        onChangeConfirmText={vm.deleteAccount.changeConfirmText}
        onChangePassword={vm.deleteAccount.changePassword}
        onSubmit={vm.deleteAccount.submit}
        onClose={vm.deleteAccount.close}
      />
    </StarryScreen>
  );
}
