import React from 'react';
import { Modal } from 'react-native';
import { PopupCard } from './Popup';

export default function ConfirmModal({
  visible,
  onClose,
  onConfirm,
  title = 'Are you sure?',
  message = '',
  confirmTitle = 'Confirm',
  cancelTitle = 'Cancel',
  icon,
  tone = 'danger',
}) {
  return (
    <Modal visible={visible} transparent animationType="fade" onRequestClose={onClose}>
      {visible ? (
        <PopupCard
          title={title}
          message={message}
          tone={tone}
          icon={icon}
          buttons={[
            { text: cancelTitle, style: 'cancel', onPress: onClose },
            {
              text: confirmTitle,
              style: tone === 'danger' ? 'destructive' : 'default',
              onPress: onConfirm,
            },
          ]}
          onAction={(btn) => btn?.onPress?.()}
        />
      ) : null}
    </Modal>
  );
}
