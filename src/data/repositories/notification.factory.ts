import { INotificationRepository } from '../../domain/repositories/notification.repository';
import { LocalNotificationRepository } from '../local/localNotification.repository';

let notificationRepoInstance: INotificationRepository = new LocalNotificationRepository();

export const getNotificationRepository = (): INotificationRepository => notificationRepoInstance;

export const setNotificationRepository = (repo: INotificationRepository): void => {
  notificationRepoInstance = repo;
};
