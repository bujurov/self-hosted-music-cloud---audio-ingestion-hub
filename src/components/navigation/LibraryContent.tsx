import { TrackListTable } from '../catalog/TrackListTable';
import { AlbumsView } from '../catalog/AlbumsView';
import { ArtistsView } from '../catalog/ArtistsView';
import { PlaylistsView } from '../catalog/PlaylistsView';
import { ExtensionHub } from '../ingestion/ExtensionHub';
import { SharedLinksView } from '../sharing/SharedLinksView';
import { StorageSettings } from '../admin/StorageSettings';
import { AdminDashboardView } from '../admin/AdminDashboardView';
import { Playlist, ServerStats, Track, User } from '../../types';

interface LibraryContentProps {
  activeTab: string;
  tracks: Track[];
  favoriteTracks: Track[];
  currentTrack: Track | null;
  isPlaying: boolean;
  playlists: Playlist[];
  currentUser: User;
  stats: ServerStats | null;
  authToken: string | null;
  selectedPlaylistId: string | null;
  offlineTrackIds: Set<string>;
  downloadProgress: Record<string, number>;
  isOfflineMode: boolean;
  offlineCoverUrls: Record<string, string>;
  onPlayTrack: (track: Track, queue?: Track[]) => void;
  onTogglePlayPause: () => void;
  onShareTrack: (track: Track) => void;
  onEditTrack: (track: Track) => void;
  onDeleteTrack: (trackId: string) => void;
  onAddToPlaylist: (playlistId: string, trackId: string) => void;
  onToggleFavorite: (trackId: string) => void;
  onDownloadOffline: (track: Track) => void;
  onRemoveOffline: (track: Track) => void;
  onSelectPlaylist: (playlistId: string | null) => void;
  onCreatePlaylist: (name: string, description: string) => void;
  onDeletePlaylist: (playlistId: string) => void;
  onRemoveTrackFromPlaylist: (playlistId: string, trackId: string) => void;
  onSharePlaylist: (playlist: Playlist) => void;
  onUpdatePlaylistCover: (playlistId: string, file: File) => void;
  onTrackIngested: (track: Track) => void;
  showToast: (message: string) => void;
}

export function LibraryContent(props: LibraryContentProps) {
  const { activeTab, tracks, favoriteTracks, currentTrack, isPlaying, playlists, currentUser, stats,
    authToken, selectedPlaylistId, offlineTrackIds, downloadProgress, isOfflineMode, offlineCoverUrls,
    onPlayTrack, onTogglePlayPause, onShareTrack, onEditTrack, onDeleteTrack, onAddToPlaylist,
    onToggleFavorite, onDownloadOffline, onRemoveOffline, onSelectPlaylist, onCreatePlaylist,
    onDeletePlaylist, onRemoveTrackFromPlaylist, onSharePlaylist, onUpdatePlaylistCover, onTrackIngested, showToast } = props;

  const trackTableProps = {
    currentTrack, isPlaying, onTogglePlayPause, onShareTrack, onEditTrack, onDeleteTrack,
    playlists, onAddToPlaylist, onToggleFavorite, currentUser, offlineTrackIds, downloadProgress,
    onDownloadOffline, onRemoveOffline, isOfflineMode, offlineCoverUrls,
  };

  return (
    <div className={`flex-1 min-h-0 px-8 py-6 pb-36 ${activeTab === 'tracks' || activeTab === 'favorites' ? 'overflow-hidden flex flex-col' : 'overflow-y-auto'}`}>
      {activeTab === 'tracks' && <TrackListTable {...trackTableProps} tracks={tracks} onPlayTrack={(track) => onPlayTrack(track, tracks)} />}
      {activeTab === 'albums' && <AlbumsView tracks={tracks} onPlayTrack={onPlayTrack} currentTrack={currentTrack} isPlaying={isPlaying} offlineCoverUrls={offlineCoverUrls} isOfflineMode={isOfflineMode} />}
      {activeTab === 'artists' && <ArtistsView tracks={tracks} onPlayTrack={onPlayTrack} currentTrack={currentTrack} isPlaying={isPlaying} />}
      {activeTab === 'playlists' && <PlaylistsView playlists={playlists} tracks={tracks} selectedPlaylistId={selectedPlaylistId}
        onSelectPlaylist={onSelectPlaylist} onCreatePlaylist={onCreatePlaylist} onDeletePlaylist={onDeletePlaylist}
        onRemoveTrackFromPlaylist={onRemoveTrackFromPlaylist} onPlayTrack={onPlayTrack} onSharePlaylist={onSharePlaylist}
        onUpdatePlaylistCover={onUpdatePlaylistCover}
        currentTrack={currentTrack} isPlaying={isPlaying} isOfflineMode={isOfflineMode} offlineCoverUrls={offlineCoverUrls} />}
      {activeTab === 'favorites' && <TrackListTable {...trackTableProps} title="Favorites" tracks={favoriteTracks} onPlayTrack={(track) => onPlayTrack(track, favoriteTracks)} />}
      {activeTab === 'extension' && <ExtensionHub onTrackIngested={onTrackIngested} />}
      {activeTab === 'shares' && <SharedLinksView authToken={authToken} showToast={showToast} />}
      {activeTab === 'settings' && <StorageSettings stats={stats} />}
      {activeTab === 'admin' && <AdminDashboardView authToken={authToken || ''} currentUser={currentUser} showToast={showToast} />}
    </div>
  );
}
