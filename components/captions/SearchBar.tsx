import React from 'react';
import Button from 'antd/es/button';
import Input from 'antd/es/input';
import SearchOutlined from '@ant-design/icons/es/icons/SearchOutlined';
import UpOutlined from '@ant-design/icons/es/icons/UpOutlined';
import DownOutlined from '@ant-design/icons/es/icons/DownOutlined';
import CloseOutlined from '@ant-design/icons/es/icons/CloseOutlined';
import type { InputRef } from "antd/es/input/Input";

interface SearchBarProps {
  searchText: string;
  searchVisible: boolean;
  searchResults: Range[];
  currentMatch: number;
  onSearchTextChange: (e: React.ChangeEvent<HTMLInputElement>) => void;
  onSearch: () => void;
  onPrevMatch: () => void;
  onNextMatch: () => void;
  onToggleSearch: () => void;
  onClearSearch: () => void;
  searchInputRef: React.RefObject<InputRef>;
}

const SearchBar: React.FC<SearchBarProps> = ({
  searchText,
  searchVisible,
  searchResults,
  currentMatch,
  onSearchTextChange,
  onSearch,
  onPrevMatch,
  onNextMatch,
  onToggleSearch,
  onClearSearch,
  searchInputRef
}) => {
  const handlePressEnter = () => {
    if (searchResults.length > 0) {
      onNextMatch();
    } else {
      onSearch();
    }
  };

  return (
    <div className={`search-bar ${searchVisible ? 'visible' : ''}`}>
      <div className="search-input-container">
        <SearchOutlined className="search-icon" />
        <Input
          ref={searchInputRef}
          placeholder="Search in messages..."
          value={searchText}
          onChange={onSearchTextChange}
          onPressEnter={handlePressEnter}
          className="search-input"
          autoFocus={searchVisible}
          suffix={
            searchText ? (
              <CloseOutlined
                onClick={onClearSearch}
                className="clear-icon"
              />
            ) : null
          }
        />
        <span className="match-counter">
          {searchResults.length > 0 ? `${currentMatch}/${searchResults.length}` : ''}
        </span>
        <Button
          icon={<UpOutlined />}
          onClick={onPrevMatch}
          className="nav-button"
          disabled={searchResults.length === 0}
        />
        <Button
          icon={<DownOutlined />}
          onClick={onNextMatch}
          className="nav-button"
          disabled={searchResults.length === 0}
        />
        <Button
          icon={<CloseOutlined />}
          onClick={onToggleSearch}
          className="close-button"
        />
      </div>
    </div>
  );
};

export default React.memo(SearchBar); 